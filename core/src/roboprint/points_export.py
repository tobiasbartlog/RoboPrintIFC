"""Bahnpunkte eines Laufs als CSV, z. B. fuer Grasshopper (docs/grasshopper/README.md).

Eine Zeile je Wegpunkt der Druckringe aus `toolpath.json`::

    x,y,z,part,strand,layer,ring,shell,kind

- `x, y, z` in mm im gewaehlten Frame (`FRAMES`, SPEC §2): P Modul, L Wand, W Arbeitsplatz,
  B Roboterbasis (wie `posx` mit `ref = DR_BASE` im DRL-Programm). Die Duese steht beim Druck
  senkrecht; ihre Gierdrehung waehlt der Planer, sie steht nur in Trajektorie und DRL. Die CSV
  traegt deshalb keine Orientierung.
- `part`, `layer` (0 = unterste Schicht), `shell`, `kind` wie in `toolpath.json`; `ring` ist der
  Index des Rings im Toolpath (ab 0, Druckreihenfolge).
- `strand`: Strang des Rings im Teil, ab 0 in Druckreihenfolge (SPEC §5.3); leer fuer Ringe, die
  die Trajektorie nicht druckt (Plan abgebrochen). Massgeblich ist wie im DRL-Emitter
  (`drl_steps`) die Trajektorie, nicht `link_next`. Aufeinanderfolgende Ringe eines Strangs
  verbindet ein gedruckter Verbinder als Gerade vom letzten Wegpunkt des einen zum ersten des
  naechsten Rings.

Geschlossene Ringe wiederholen am Ende den ersten Wegpunkt (wie im Toolpath). Kopfzeilen mit `#`
nennen Frame, Lauf und nicht machbare Teile. Kopien (`same_as`) haben dieselbe Welt wie ihr
Repraesentant (`roboprint.export`); Toolpath und Straenge werden je Repraesentant einmal gelesen,
nur `part.json` (T_LP) ist je Teil.
"""

from __future__ import annotations

import json
import re
from collections.abc import Iterator, Sequence
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import numpy as np

from roboprint import frames
from roboprint.drl_steps import STRAND_KINDS

FRAMES: dict[str, str] = {
    "P": "Modul: Ursprung in der Mitte der Modulunterseite, Achsen wie die Wand",
    "L": "Wand: Ursprung an der min-Ecke der Wand, X entlang der Wand, Z oben",
    "W": "Arbeitsplatz: Koordinaten des Tischmodells, Boden z = 0",
    "B": "Roboterbasis: wie posx mit ref = DR_BASE im DRL-Programm",
}
COLUMNS = ("x", "y", "z", "part", "strand", "layer", "ring", "shell", "kind")


@dataclass(frozen=True)
class _Ring:
    layer: int
    shell: int
    kind: str
    points_W: np.ndarray  # (n, 3) mm


@dataclass
class PointsCsv:
    """Vorgeschlagener Dateiname und die CSV-Zeilen (je Ring ein Block mit Zeilenenden)."""

    filename: str
    lines: Iterator[str]


def _read(path: Path) -> Any:
    return json.loads(path.read_text(encoding="utf-8"))


def ring_strands(kind: Sequence[str], ring: Sequence[int], n_rings: int) -> list[int | None]:
    """Strang je Ring. Ein Strang beginnt mit einem `print`-Sample, dem weder `print` noch
    `link` vorausgeht (Regel des DRL-Emitters `drl_steps`); Ringe ohne Druck-Sample: None."""
    out: list[int | None] = [None] * n_rings
    strand, prev = -1, None
    for k, r in zip(kind, ring, strict=True):
        if k == "print":
            if prev not in STRAND_KINDS:
                strand += 1
            if out[r] is None:
                out[r] = strand
        prev = k
    return out


def _array(data: bytes, key: str) -> list[Any]:
    """Ein flaches Array (`kind`, `ring`) aus trajectory.json. Die Datei ist bei grossen Teilen
    > 20 MB (q, tcp, witness); geparst wird nur das Array, ganz nur als Rueckfall."""
    m = re.search(rb'"' + key.encode() + rb'"\s*:\s*\[', data)
    if m is not None:
        end = data.find(b"]", m.end())
        if end >= 0:
            return json.loads(data[m.end() - 1 : end + 1])
    return json.loads(data)[key]


def _load(pdir: Path) -> tuple[list[_Ring], list[int | None]]:
    rings = [
        _Ring(
            int(r["layer"]),
            int(r["shell"]),
            str(r["kind"]),
            np.asarray([w[:3] for w in r["waypoints"]], dtype=float),
        )
        for r in _read(pdir / "toolpath.json")["rings"]
    ]
    data = (pdir / "trajectory.json").read_bytes()
    return rings, ring_strands(_array(data, "kind"), _array(data, "ring"), len(rings))


def transform_from_W(frame: str, part: dict[str, Any], T_WB: Any) -> np.ndarray:  # noqa: N802, N803
    """4x4, das Punkte aus W in den Frame `frame` abbildet; `part` ist der Inhalt von part.json."""
    if frame == "W":
        return np.eye(4)
    if frame == "B":
        return frames.invert(T_WB)
    T_PW = frames.invert(part["T_WP"])  # noqa: N806
    if frame == "P":
        return T_PW
    if frame == "L":
        return np.asarray(part["T_LP"], dtype=float) @ T_PW
    raise ValueError(f"unbekannter Frame {frame!r}, erlaubt: {', '.join(FRAMES)}")


def _rows(part_id: str, rings: list[_Ring], strands: list[int | None], T: np.ndarray) -> Iterator[str]:  # noqa: N803
    for i, (r, s) in enumerate(zip(rings, strands, strict=True)):
        tail = f",{part_id},{'' if s is None else s},{r.layer},{i},{r.shell},{r.kind}\n"
        pts = frames.transform_points(T, r.points_W).tolist()
        yield "".join(f"{x:.3f},{y:.3f},{z:.3f}{tail}" for x, y, z in pts)


def csv_export(run_dir: Path, frame: str = "L", part_ids: Sequence[str] | None = None) -> PointsCsv:
    """Bahnpunkte aller Teile (`part_ids` None) oder der genannten, in Laufreihenfolge.
    ValueError bei unbekanntem Frame, KeyError bei unbekanntem Teil; geprueft wird sofort, die
    Zeilen entstehen erst beim Lesen von `lines`."""
    if frame not in FRAMES:
        raise ValueError(f"unbekannter Frame {frame!r}, erlaubt: {', '.join(FRAMES)}")
    summary = _read(run_dir / "summary.json")
    entries = summary["parts"]
    if part_ids is not None:
        known = {e["part_id"] for e in entries}
        missing = [p for p in part_ids if p not in known]
        if missing:
            raise KeyError(f"Teil nicht im Lauf: {', '.join(missing)}")
        wanted = set(part_ids)
        entries = [e for e in entries if e["part_id"] in wanted]
    T_WB = _read(run_dir / "scene.json")["workstation"]["T_WB"]  # noqa: N806
    scenario = str(summary.get("scenario_id", "lauf"))
    which = entries[0]["part_id"] if part_ids is not None and len(entries) == 1 else "alle"
    filename = re.sub(r"[^A-Za-z0-9_.-]", "_", f"{scenario}_{which}_{frame}.csv")

    def lines() -> Iterator[str]:
        bad = [e["part_id"] for e in entries if e["status"] != "machbar"]
        yield "# RoboPrintIFC Bahnpunkte (Wegpunkte der Druckringe), Laengen in mm\n"
        yield f"# frame={frame} {FRAMES[frame]}\n"
        yield f"# run={scenario} parts={len(entries)}" + (
            f" nicht machbar: {' '.join(bad)}\n" if bad else "\n"
        )
        yield ",".join(COLUMNS) + "\n"
        shared = {e["same_as"] for e in entries if e.get("same_as")}
        cache: dict[str, tuple[list[_Ring], list[int | None]]] = {}
        for e in entries:
            src = e.get("same_as") or e["part_id"]
            loaded = cache.get(src) or _load(run_dir / "parts" / src)
            if src in shared:
                cache[src] = loaded
            part = _read(run_dir / "parts" / e["part_id"] / "part.json")
            yield from _rows(e["part_id"], *loaded, transform_from_W(frame, part, T_WB))

    return PointsCsv(filename, lines())


def write_csv(run_dir: Path, out: Path, frame: str = "L", part_ids: Sequence[str] | None = None) -> Path:
    """Schreibt die CSV nach `out` (Datei) bzw. `out/<Dateiname>` (Ordner); liefert den Pfad."""
    exp = csv_export(run_dir, frame, part_ids)
    target = out / exp.filename if out.is_dir() else out
    with target.open("w", encoding="utf-8", newline="") as f:
        f.writelines(exp.lines)
    return target
