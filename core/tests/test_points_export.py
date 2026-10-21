"""Bahnpunkte als CSV (`points_export`): Frame B gegen die Posen im DRL-Programm, Frame L gegen die
Wandlage, Straenge gegen die Pumpe im Programm; dazu API und CLI."""

from __future__ import annotations

import json
import re
from pathlib import Path

import numpy as np
import pytest
from fastapi.testclient import TestClient

from roboprint import export, frames, points_export
from roboprint.api import create_app
from roboprint.assets import REPO_ROOT, load_workstation
from roboprint.cli import main
from roboprint.contracts import dump_json
from roboprint.geometry import make_box
from roboprint.pipeline import _scene
from roboprint.planner import from_overrides, plan_part
from test_export import P, _ctx, _job

FIXTURES = REPO_ROOT / "web" / "fixtures"


def _write_run(out: Path, link_max_mm: float) -> Path:
    """Lauf mit zwei gleichen Modulen 200 x 100 x 40 mm nebeneinander in einer Wand (x = 0 / 200)."""
    mesh = make_box([200, 100, 40], origin=[-100, -50, 0.0])
    params = from_overrides({"link_max_mm": link_max_mm}, 10.0)
    pp = plan_part(mesh, "M01", params, placement=frames.Placement(-500.0, -325.0, 0.0))
    jobs = [_job(mesh, "M01", "W1", 0.0), _job(mesh, "M02", "W1", 200.0)]
    entries = export.export_parts(_ctx(out, jobs, [pp, pp]))
    dump_json(_scene(P, REPO_ROOT), out / "scene.json")
    summary = {"scenario_id": "pts_test", "parts": [e.model_dump() for e in entries]}
    (out / "summary.json").write_text(json.dumps(summary), encoding="utf-8")
    return out


@pytest.fixture(scope="module", params=[60.0, 0.0], ids=["strang", "je-ring"])
def run(request, tmp_path_factory) -> Path:
    return _write_run(tmp_path_factory.mktemp("run"), request.param)


def _table(run_dir: Path, frame: str, parts: list[str] | None = None) -> tuple[list[str], list[list[str]]]:
    text = "".join(points_export.csv_export(run_dir, frame, parts).lines)
    lines = text.splitlines()
    head = [ln for ln in lines if ln.startswith("#")]
    assert lines[len(head)] == ",".join(points_export.COLUMNS)
    return head, [ln.split(",") for ln in lines[len(head) + 1 :]]


def _xyz(rows: list[list[str]], part: str | None = None) -> np.ndarray:
    return np.array([[float(v) for v in r[:3]] for r in rows if part is None or r[3] == part])


def _drl_targets(run_dir: Path, part: str) -> np.ndarray:
    text = (run_dir / "parts" / part / "program.v2.drl").read_text(encoding="ascii")
    posx = re.findall(r"movel\(posx\(([^)]*)\)", text)
    return np.array([[float(v) for v in m.split(",")[:3]] for m in posx])


def test_frame_B_sind_die_drl_posen(run: Path) -> None:
    """Jeder Wegpunkt in B ist ein movel-Ziel des Programms (DRL: 4 Nachkommastellen, CSV: 3)."""
    _, rows = _table(run, "B", ["M01"])
    pts, targets = _xyz(rows), _drl_targets(run, "M01")
    d = np.linalg.norm(pts[:, None, :] - targets[None, :, :], axis=2).min(axis=1)
    assert len(pts) > 100 and float(d.max()) < 2e-3
    T_BW = frames.invert(frames.T_WB(load_workstation()))  # noqa: N806
    _, rows_w = _table(run, "W", ["M01"])
    np.testing.assert_allclose(frames.transform_points(T_BW, _xyz(rows_w)), pts, atol=2e-3)


def test_frame_W_ist_der_toolpath(run: Path) -> None:
    _, rows = _table(run, "W", ["M02"])
    tp = json.loads((run / "parts" / "M02" / "toolpath.json").read_text(encoding="utf-8"))
    wps = np.array([w[:3] for r in tp["rings"] for w in r["waypoints"]])
    np.testing.assert_allclose(_xyz(rows), wps, atol=5e-4)
    rings = [int(r[6]) for r in rows]
    assert rings == sorted(rings) and rings[-1] == len(tp["rings"]) - 1


def test_frame_L_setzt_die_module_in_die_wand(run: Path) -> None:
    """In L liegen beide Module in ihrem Wandabschnitt; die Bahn von M02 ist die von M01 + 200 mm."""
    _, rows = _table(run, "L")
    a, b = _xyz(rows, "M01"), _xyz(rows, "M02")
    assert np.all(a.min(axis=0) > 0.0) and np.all(a.max(axis=0) < [200.0, 100.0, 40.0 + 1e-6])
    np.testing.assert_allclose(b, a + [200.0, 0.0, 0.0], atol=2e-3)
    _, rows_p = _table(run, "P")
    np.testing.assert_allclose(_xyz(rows_p, "M01"), _xyz(rows_p, "M02"), atol=1e-9)
    np.testing.assert_allclose(_xyz(rows_p, "M01"), a - [100.0, 50.0, 0.0], atol=2e-3)


def test_straenge_wie_die_pumpe_im_programm(run: Path) -> None:
    """Je Strang einmal Pumpe an (SPEC §5.3); Straenge fortlaufend ab 0, je Ring eine Nummer."""
    _, rows = _table(run, "P", ["M01"])
    drl = (run / "parts" / "M01" / "program.v2.drl").read_text(encoding="ascii")
    pump_on = [v for v in re.findall(r"set_analog_output\(ch=1, val=([0-9.]+)\)", drl) if float(v) > 0]
    by_ring = {int(r[6]): int(r[4]) for r in rows}
    assert sorted(set(by_ring.values())) == list(range(len(pump_on)))
    assert list(by_ring.values()) == sorted(by_ring.values())
    tp = json.loads((run / "parts" / "M01" / "toolpath.json").read_text(encoding="utf-8"))
    if not any(r["link_next"] for r in tp["rings"]):
        assert len(pump_on) == len(tp["rings"])


def test_ring_strands_regeln() -> None:
    kind = ["transfer", "lower", "approach", "print", "print", "link", "print", "retract", "lift"]
    kind += ["transfer", "lower", "approach", "print", "retract", "lift"]
    ring = [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2]
    assert points_export.ring_strands(kind, ring, 4) == [0, 0, 1, None]


def test_array_auch_eingerueckt() -> None:
    data = json.dumps({"q": [[0.0, 1.0]], "ring": [0, 1], "kind": ["print", "link"]}, indent=2).encode()
    assert points_export._array(data, "ring") == [0, 1]  # noqa: SLF001
    assert points_export._array(data, "kind") == ["print", "link"]  # noqa: SLF001


def test_kopf_und_fehler(run: Path) -> None:
    head, _ = _table(run, "B")
    assert head[1].startswith("# frame=B Roboterbasis") and "parts=2" in head[2]
    assert points_export.csv_export(run, "P", ["M02"]).filename == "pts_test_M02_P.csv"
    with pytest.raises(KeyError):
        points_export.csv_export(run, "L", ["M09"])
    with pytest.raises(ValueError):
        points_export.csv_export(run, "G")


def test_api_und_skript(tmp_path: Path) -> None:
    app = create_app(FIXTURES, tmp_path / "projects", REPO_ROOT)
    with TestClient(app) as c:
        url = "/api/export/points.csv"
        r = c.get(url, params={"run_id": "run_demo", "frame": "W"})
        assert r.status_code == 200 and r.headers["content-type"].startswith("text/csv")
        assert 'filename="fixture_run_demo_alle_W.csv"' in r.headers["content-disposition"]
        tp = json.loads((FIXTURES / "run_demo" / "parts" / "P01" / "toolpath.json").read_text("utf-8"))
        n = sum(len(ring["waypoints"]) for ring in tp["rings"])
        assert len(r.text.splitlines()) == 4 + n and "nicht machbar: P01" in r.text
        part = c.get(url, params={"run_id": "run_demo", "part_id": "P01"})
        assert part.status_code == 200 and "# frame=L" in part.text
        assert c.get(url, params={"run_id": "run_demo", "part_id": "X"}).status_code == 404
        assert c.get(url, params={"run_id": "run_demo", "frame": "G"}).status_code == 422
        assert c.get(url, params={"run_id": "nix"}).status_code == 404
        gh = c.get("/api/export/grasshopper.py")
        assert gh.status_code == 200 and "def read_csv" in gh.text


def test_cli(tmp_path: Path) -> None:
    assert main(["export-points", str(FIXTURES / "run_demo"), "--frame", "P", "--out", str(tmp_path)]) == 0
    out = tmp_path / "fixture_run_demo_alle_P.csv"
    assert out.read_text(encoding="utf-8").splitlines()[3] == ",".join(points_export.COLUMNS)
