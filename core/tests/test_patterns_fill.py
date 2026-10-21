"""Wandberührung der Rautenkette, Füllgrad und Ziel-Füllgrad (`patterns.fill`).

Geprüft wird gegen die Geometrie der Bahn selbst (Abstand der Raupen zur Endkappe, Flächen aus
shapely), nicht gegen Werte aus `meta`."""

from __future__ import annotations

import math

import numpy as np
import pytest
from shapely.geometry import box

from roboprint.patterns import LayerPath, ParamSpec, Pattern, Segment, fill_ratio, preview, solve_fill

W = 30.0
DELTA = W - 1.0  # Mittellinienabstand an Kontakten (Sollüberlappung 1 mm)


def fugenwand(size, **params):
    return preview({"pattern": "fugenwand", "params": {"belt": False, **params}}, size)


def end_distances(d) -> tuple[float, float]:
    """Kleinster waagrechter Abstand der Stege (web) zur Mittellinie der linken bzw. rechten
    Endkappe, gemessen an den Bahnpunkten."""
    x0, _, x1, _ = d["outline"]["bounds"]
    pts = np.array(
        [p for lp in d["paths"] for s in lp["segments"] if s["kind"] == "web" for p in s["points"]]
    )
    return float(pts[:, 0].min() - (x0 + W / 2)), float((x1 - W / 2) - pts[:, 0].max())


# ----------------------------------------------------------------- Wandberührung


@pytest.mark.parametrize(
    ("size", "field"),
    [((600, 200), 200), ((600, 200), 180), ((1000, 300), 250), ((1000, 200), 200), ((1200, 365), 300)],
)
def test_wall_contact_end_rhombs_touch_end_caps(size, field):
    """Ohne Wandberührung bleibt zwischen äußerer Raute und Endkappe ein Spalt; mit ihr liegt der
    Steg an beiden Enden im Kontaktabstand δ (Sehnenfehler ≤ 0,5 mm), ein Strang, keine Fehler."""
    off = fugenwand(size, field_length_mm=field)
    on = fugenwand(size, field_length_mm=field, wall_contact=True)
    assert min(end_distances(off)) > W + 5.0
    left, right = end_distances(on)
    for dist in (left, right):
        assert DELTA - 0.6 <= dist <= DELTA + 0.6
    assert on["ok"] and on["metrics"]["strands"] == 1 and not on["notes"]
    assert on["metrics"]["wall_gap_mm"] == [-1.0, -1.0]
    # gemessene Kontakte an beiden Endkappen (Art `shell`, Wandmitte)
    x0, _, x1, _ = on["outline"]["bounds"]
    caps = [c for c in on["contacts"] if c["kind"] == "shell" and abs(c["at"][1]) < 20]
    assert any(abs(c["at"][0] - (x0 + W / 2 + DELTA / 2)) < 3 for c in caps)
    assert any(abs(c["at"][0] - (x1 - W / 2 - DELTA / 2)) < 3 for c in caps)


def test_wall_contact_600x200_without_warnings():
    """Bild des Nutzers (600 × 200, Feldlänge 200): Mit Wandberührung ohne M6-Warnung, weil die
    äußere Hälfte der Endraute so breit wird, dass der Fugenhaken mit vollem Radius passt."""
    d = fugenwand((600, 200), field_length_mm=200, wall_contact=True)
    assert d["violations"] == []
    meta = d["paths"][0]["meta"]
    assert meta["hook_radius_mm"] == W
    assert meta["end_rhomb_half_mm"] > meta["rhomb_spacing_mm"] / 2


@pytest.mark.parametrize(
    "change",
    [
        {"node_length_mm": 20.0},
        {"apex_length_mm": 40.0},
        {"contact_overlap_mm": 2.5},
        {"hook_radius_mm": 35.0},
        {"field_length_mm": 260.0},
        {"joint_contact_mm": 10.0},
    ],
)
def test_wall_contact_survives_other_params(change):
    """Andere Regler verstellen, die Wandberührung bleibt (Spalt ≤ 0 an beiden Enden)."""
    d = fugenwand((1000, 300), **{"field_length_mm": 200, "wall_contact": True, **change})
    overlap = change.get("contact_overlap_mm", 1.0)
    left, right = end_distances(d)
    for dist in (left, right):
        assert dist <= W - overlap + 0.6
    assert d["ok"] and not d["notes"]


def test_wall_contact_belt_moves_end_nodes_to_cap():
    """Mit Gurt setzt die Wandberührung die Endknoten an die Endkappe (wie `end_node = Endkappe`)."""
    p = {"pattern": "fugenwand", "params": {"belt": True, "end_node": "Feldmitte", "field_length_mm": 250}}
    off = preview(p, (1000, 300))
    on = preview({**p, "params": {**p["params"], "wall_contact": True}}, (1000, 300))
    assert min(off["metrics"]["wall_gap_mm"]) > 50
    assert on["metrics"]["wall_gap_mm"] == [-1.0, -1.0]
    assert on["ok"]


def test_wall_gap_formula_without_contact():
    """Ohne Wandberührung: Spitze bei F/4, Spalt = F/4 + δ/2 − w/2 − w (600 × 200, F = 200: 19,5 mm)."""
    d = fugenwand((600, 200), field_length_mm=200)
    assert d["metrics"]["wall_gap_mm"] == [19.5, 19.5]
    left, _ = end_distances(d)
    assert left == pytest.approx(19.5 + W, abs=0.6)


# ----------------------------------------------------------------- Füllgrad


def _path(*lines):
    return LayerPath(0, 0, [Segment("outer", 0, np.array(line, float)) for line in lines])


def test_fill_ratio_single_bead_and_clipping():
    """Eine Raupe: Stadion L·w + π·(w/2)²; was über den Querschnitt hinausragt, zählt nicht."""
    sec = box(-500, -100, 500, 100)
    lp = _path([[-200, 0], [200, 0]])
    expect = (400 * W + math.pi * (W / 2) ** 2) / sec.area
    assert fill_ratio([lp], sec, W) == pytest.approx(expect, rel=2e-3)
    edge = _path([[-200, 100], [200, 100]])  # Mittellinie auf dem Rand: halbe Raupe innen
    assert fill_ratio([edge], sec, W) == pytest.approx(expect / 2, rel=3e-3)


def test_fill_ratio_counts_overlap_once():
    """Zwei parallele Raupen (zwei Pfade) im Kontaktabstand δ: Die Überlappung zählt einmal.
    Überlappung = Streifen L·(w − δ) plus je Ende eine halbe Linse zweier Kreise (r = w/2, Abstand δ)."""
    sec = box(-500, -100, 500, 100)
    a, b = _path([[-200, 0], [200, 0]]), _path([[200, DELTA], [-200, DELTA]])
    r = W / 2
    lens = 2 * r * r * math.acos(DELTA / (2 * r)) - DELTA / 2 * math.sqrt(4 * r * r - DELTA**2)
    stadium = 400 * W + math.pi * r * r
    expect = 2 * stadium - (400 * (W - DELTA) + lens)
    assert fill_ratio([a, b], sec, W) == pytest.approx(expect / sec.area, rel=2e-3)
    assert fill_ratio([], sec, W) == 0.0


def test_preview_fill_ratio_matches_cells():
    """Füllgrad der Vorschau und Hohlräume ergänzen sich: (1 − Füllgrad)·A ≥ Summe der Zellen."""
    d = fugenwand((1000, 300), field_length_mm=250)
    fill = d["metrics"]["fill_ratio"]
    area = 1000 * 300
    cells = sum(c["area_mm2"] for c in d["metrics"]["cells"])
    assert 0 < fill < 1
    assert (1 - fill) * area >= cells - 1.0
    assert (1 - fill) * area - cells < 0.02 * area  # Rest: Zwickel < w²/2, die nicht als Zelle zählen
    schalen = preview({"pattern": "schalen", "params": {}}, (1000, 300))["metrics"]["fill_ratio"]
    assert fill > schalen  # Stege füllen mehr als zwei Schalen allein


# ----------------------------------------------------------------- Ziel-Füllgrad


def test_solve_fill_reaches_target_and_preview_confirms():
    """Zickzack 1000 × 300, Ziel 70 %: getroffen (±0,5 Prozentpunkte), die Vorschau mit den
    gefundenen Werten zeigt denselben Füllgrad und keine Regelfehler."""
    spec = {"pattern": "zickzack", "params": {}}
    res = solve_fill(spec, (1000, 300), 0.70)
    assert res["reached"] and res["valid"]
    assert abs(res["fill_ratio"] - 0.70) <= 0.005
    d = preview({**spec, "params": res["params"]}, (1000, 300))
    assert d["ok"] and d["metrics"]["fill_ratio"] == pytest.approx(res["fill_ratio"], abs=1e-3)
    assert set(res["params"]) == {"wavelength_mm", "round_radius_mm"}


def test_solve_fill_keeps_wall_contact():
    """Mit eingeschalteter Wandberührung sucht der Löser nur unter berührenden Varianten."""
    spec = {"pattern": "fugenwand", "params": {"belt": False, "wall_contact": True, "field_length_mm": 300}}
    res = solve_fill(spec, (1000, 300), 0.75)
    assert res["reached"]
    d = preview({**spec, "params": {**spec["params"], **res["params"]}}, (1000, 300))
    assert d["metrics"]["wall_gap_mm"] == [-1.0, -1.0]
    assert d["metrics"]["fill_ratio"] == pytest.approx(res["fill_ratio"], abs=1e-3)


def test_solve_fill_offers_variant_without_warnings():
    """Rautenkette mit Wandberührung, 600 × 200, Ziel 75 %: Getroffen wird es nur mit M6-Warnungen;
    `alternative` nennt eine gültige Variante ohne Warnungen, und die Vorschau bestätigt beides."""
    spec = {"pattern": "fugenwand", "params": {"belt": False, "wall_contact": True, "field_length_mm": 200}}
    res = solve_fill(spec, (600, 200), 0.75)
    assert res["reached"] and res["warnings"] > 0
    alt = res["alternative"]
    assert alt is not None
    d = preview({**spec, "params": {**spec["params"], **alt["params"]}}, (600, 200))
    assert d["ok"] and d["violations"] == []
    assert d["metrics"]["fill_ratio"] == pytest.approx(alt["fill_ratio"], abs=1e-3)
    assert d["metrics"]["wall_gap_mm"] == [-1.0, -1.0]


def test_solve_fill_unreachable_reports_nearest():
    """Ziel außerhalb des Machbaren: nicht getroffen, nächster gültiger Füllgrad und Bereich."""
    res = solve_fill({"pattern": "zickzack", "params": {}}, (1000, 300), 0.97)
    assert not res["reached"] and res["valid"]
    lo, hi = res["range"]
    assert res["fill_ratio"] == pytest.approx(hi, abs=1e-6)
    assert lo < hi < 0.97
    assert "nicht erreichbar" in res["message"]


@pytest.mark.parametrize(
    ("spec", "kwargs"),
    [
        ({"pattern": "schalen", "params": {}}, {}),
        ({"pattern": "topologie", "params": {}}, {}),
        ({"pattern": "zickzack", "params": {}}, {"knobs": ["phase"]}),
        ({"pattern": "zickzack", "params": {}}, {"target": 1.0}),
    ],
)
def test_solve_fill_rejects_invalid_requests(spec, kwargs):
    kwargs = {"target": 0.7, **kwargs}
    with pytest.raises(ValueError):
        solve_fill(spec, (1000, 300), kwargs.pop("target"), **kwargs)


def test_fill_params_must_be_numeric_params():
    flag = ParamSpec("flag", "Schalter", False, "", kind="bool")
    with pytest.raises(ValueError, match="Füllgrad-Regler"):
        Pattern("probe", "infill", "Probe", lambda ctx: [], (flag,), fill_params=("flag",))
    with pytest.raises(ValueError, match="Füllgrad-Regler"):
        Pattern("probe", "infill", "Probe", lambda ctx: [], (flag,), fill_params=("fehlt",))
