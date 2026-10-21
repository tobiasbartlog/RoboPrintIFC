"""Füllgrad einer Schicht und Suche nach Reglerwerten für einen Ziel-Füllgrad (Mustererstellung).

**Füllgrad** = Querschnittsfläche unter Raupen / Querschnittsfläche. Die Raupenfläche ist die
Vereinigung der Mittellinien ⊕ w/2 aller Pfade der Schicht (`metrics.bead_area`): Kontakte und
Überlappungen zählen einmal, Raupe außerhalb des Querschnitts zählt nicht. Der Rest sind die
Hohlräume (Zellen) der Wand.

**Ziel-Füllgrad** (`solve_fill`): Die Füllgrad-Regler des Musters (`Pattern.fill_params`, grob vor
fein) werden der Reihe nach so eingestellt, dass der Füllgrad der Vorschau dem Ziel möglichst
nahekommt:

1. Raster über den Bereich des Reglers (13 Werte, Feinregler 7, geometrisch bei Bereichen ab > 0 mit
   max/min > 4, sonst linear), dazu der aktuelle Wert.
2. Zwei Verfeinerungen zwischen den Nachbarn des besten Werts (je 4 Werte). Alle Werte liegen auf
   der Schrittweite der ParamSpec, damit der Regler sie genau so anzeigt.

Gültig ist ein Kandidat ohne Regelfehler und ohne Hinweis (Rückfall auf Schalen, Infill entfällt):
Sonst träfe die Suche den Füllgrad mit einem anderen Muster als dem gewählten. Unter den gültigen
gewinnt die kleinste Abweichung (auf 0,05 Prozentpunkte gleich), dann weniger Warnungen, dann der
Wert näher am Ausgangswert. Der nächste Regler kommt nur dran, solange die Abweichung über der
Toleranz (±0,5 Prozentpunkte) liegt; er startet von der nächsten Stufe des ersten Reglers unter
und über dem Ziel. Alle anderen Parameter bleiben, wie sie sind, also auch `wall_contact`: Eine
eingeschaltete Wandberührung bleibt erhalten.

Hat das Ergebnis Warnungen (z. B. M6, Radius < w), nennt `alternative` die gültige Variante ohne
Warnungen mit dem Füllgrad am nächsten am Ziel, sofern die Suche eine gefunden hat.
"""

from __future__ import annotations

import math
import time
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

import numpy as np
import shapely

from roboprint.patterns import registry
from roboprint.patterns.metrics import bead_area
from roboprint.patterns.types import LayerPath, ParamSpec

#: Rasterwerte des ersten Reglers und der Feinregler, Werte je Verfeinerung, Verfeinerungen,
#: Startstufen der Feinregler
GRID = 13
GRID_FINE = 7
REFINE = 4
ROUNDS = 2
SEEDS = 2
#: Toleranz und Gleichstand der Abweichung (Anteil): ±0,5 Prozentpunkte, ein ganzzahliges
#: Ziel in % gilt also als getroffen, wenn der Füllgrad darauf rundet
TOL = 0.005
TIE = 0.0005
#: Zeitbudget der Suche (s); danach gilt der beste Kandidat bis dahin
BUDGET_S = 6.0


def fill_ratio(paths: Sequence[LayerPath], section: Any, w: float) -> float | None:
    """Füllgrad der Pfade einer Schicht im Querschnitt `section` (0..1); None ohne Fläche."""
    if section.is_empty or section.area <= 0:
        return None
    if not paths:
        return 0.0
    beads = shapely.union_all([bead_area(lp, w) for lp in paths])
    return float(beads.intersection(section).area / section.area)


@dataclass
class _Candidate:
    values: dict[str, float]
    fill: float | None
    valid: bool
    warnings: int


def _snap(v: float, spec: ParamSpec) -> float:
    lo = spec.minimum if spec.minimum is not None else -math.inf
    hi = spec.maximum if spec.maximum is not None else math.inf
    step = spec.step or (1.0 if spec.kind == "int" else 0.0)
    if step > 0:
        v = round(v / step) * step
    v = min(max(v, lo), hi)
    return float(int(round(v))) if spec.kind == "int" else round(float(v), 6)


def _grid(spec: ParamSpec, current: float, n: int, extent: float) -> list[float]:
    """Rasterwerte über den Bereich; Längenregler (mm, Minimum > 0, z. B. Feld- oder Wellenlänge)
    höchstens bis zur doppelten Querschnittsausdehnung `extent`: Darüber ändert sich nichts mehr
    (ein Feld, eine Welle), das Raster wird dort dichter, wo der Füllgrad springt."""
    lo = spec.minimum if spec.minimum is not None else current / 2.0
    hi = spec.maximum if spec.maximum is not None else max(current * 2.0, lo + 1.0)
    if spec.unit == "mm" and lo > 0:
        hi = min(hi, max(2.0 * extent, 2.0 * lo))
    pts = np.geomspace(lo, hi, n) if lo > 0 and hi / lo > 4.0 else np.linspace(lo, hi, n)
    return sorted({_snap(float(v), spec) for v in pts} | {current})


def _fmt_pct(x: float) -> str:
    return f"{x * 100:.1f}".replace(".", ",") + " %"


def _fmt_value(v: float, spec: ParamSpec) -> str:
    text = f"{v:g}".replace(".", ",")
    return f"{spec.label} {text} {spec.unit}".rstrip()


def solve_fill(
    spec: Mapping[str, Any],
    outline: Any = None,
    target: float = 0.5,
    layer: int = 0,
    *,
    knobs: Sequence[str] | None = None,
    tol: float = TOL,
    budget_s: float = BUDGET_S,
) -> dict[str, Any]:
    """Reglerwerte für den Ziel-Füllgrad `target` (0..1), Verfahren siehe Modul-Docstring.

    `spec`: Preset-Dict `{pattern, params, name?}` wie für `preview`; `knobs`: Regler statt
    `Pattern.fill_params`. ValueError bei Grundmuster, Muster ohne Füllgrad-Regler, unbekanntem
    Regler oder Ziel außerhalb von (0, 1).

    Rückgabe: `{pattern, target_fill, fill_ratio, error, reached, valid, warnings, params, knobs,
    changed, range, alternative, evaluations, message, timing_ms}`; `params` = Werte aller Regler
    aus `knobs` (zum Übernehmen), `range` = kleinster und größter gültiger Füllgrad der Suche,
    `alternative` = `{fill_ratio, params, changed}` ohne Warnungen oder None."""
    from roboprint.patterns.metrics import measure
    from roboprint.patterns.notes import layer_notes
    from roboprint.patterns.plan import plan_pattern
    from roboprint.patterns.preview import BASE_NAMES, make_outline, preset_params

    t0 = time.perf_counter()
    if not 0.0 < float(target) < 1.0:
        raise ValueError("Ziel-Füllgrad muss zwischen 0 und 100 % liegen")
    name = spec.get("pattern") or "schalen"
    if name in BASE_NAMES:
        raise ValueError(f"Das Grundmuster {name!r} hat keine Regler für den Füllgrad")
    pat = registry.get(name)
    specs = {p.name: p for p in pat.params}
    knobs = list(knobs) if knobs else list(pat.fill_params)
    if not knobs:
        raise ValueError(f"Das Muster {name!r} hat keine Regler für den Füllgrad")
    for k in knobs:
        if k not in specs or specs[k].kind not in ("float", "int"):
            raise ValueError(f"{k!r} ist kein Zahlenregler des Musters {name!r}")
    base = dict(spec.get("params") or {})
    start = {k: float(specs[k].check(base.get(k, specs[k].default))) for k in knobs}
    span = {k: max((specs[k].maximum or 1.0) - (specs[k].minimum or 0.0), 1e-9) for k in knobs}
    cache: dict[tuple, _Candidate] = {}
    geom = make_outline(outline if outline is not None else spec.get("outline"))
    # Nur die gezeigte Schicht: Der Querschnitt ist prismatisch, den Schichtwechsel prüft die
    # Vorschau mit den gefundenen Werten (halbe Rechenzeit je Kandidat)
    sections = {layer: geom}
    x0, y0, x1, y1 = geom.bounds
    extent = max(x1 - x0, y1 - y0)

    def evaluate(values: dict[str, float]) -> _Candidate:
        key = tuple(sorted(values.items()))
        if key not in cache:
            params = preset_params({**spec, "params": {**base, **values}})
            paths = plan_pattern(sections, params)
            rep = measure(paths, sections, params)
            fill = fill_ratio(paths, geom, params.w)
            valid = fill is not None and rep.ok and not layer_notes(paths, sections)
            cache[key] = _Candidate(dict(values), fill, valid, len(rep.violations) - len(rep.errors))
        return cache[key]

    def score(c: _Candidate) -> tuple:
        """Gültig vor ungültig; außerhalb der Toleranz zählt die Abweichung, innerhalb gewinnen
        weniger Warnungen; dann die Abweichung, dann die kleinste Änderung."""
        if c.fill is None:
            return (True, math.inf, math.inf, math.inf, math.inf)
        err = abs(c.fill - target)
        dist = sum(abs(c.values[k] - start[k]) / span[k] for k in knobs)
        return (not c.valid, round(max(err - tol, 0.0) / TIE), c.warnings, round(err / TIE), dist)

    first = evaluate(start)

    def done(c: _Candidate) -> bool:
        """Ziel getroffen, ohne mehr Warnungen als die Ausgangseinstellung."""
        return c.valid and c.fill is not None and abs(c.fill - target) <= tol and c.warnings <= first.warnings

    def over_budget() -> bool:
        return time.perf_counter() - t0 > budget_s

    def search(k: str, best: _Candidate, n_grid: int) -> _Candidate:
        """Ein Regler: Raster, dann Verfeinerung zwischen den Nachbarn des besten Werts."""
        grid = _grid(specs[k], best.values[k], n_grid, extent)
        seen = {best.values[k]}
        for _ in range(ROUNDS + 1):
            for v in grid:
                if over_budget():
                    return best
                seen.add(v)
                best = min(best, evaluate({**best.values, k: v}), key=score)
            if done(best):
                return best
            vals = sorted(seen)
            i = vals.index(best.values[k])
            a, b = vals[max(i - 1, 0)], vals[min(i + 1, len(vals) - 1)]
            grid = sorted({_snap(float(v), specs[k]) for v in np.linspace(a, b, REFINE + 2)} - seen)
            if not grid:
                break
        return best

    best = search(knobs[0], first, GRID)
    if not done(best) and len(knobs) > 1:
        # Der erste Regler setzt oft eine ganze Zahl (Felder, Wellen): Der Füllgrad springt. Die
        # Feinregler starten deshalb von der nächsten Stufe unter und über dem Ziel (sie können den
        # Füllgrad heben oder senken), nicht nur von der besten.
        tried = [c for c in cache.values() if c.valid and c.fill is not None]
        tried = [c for c in tried if all(c.values[k] == best.values[k] for k in knobs[1:])]
        below = sorted((c for c in tried if c.fill <= target), key=score)[:1]
        above = sorted((c for c in tried if c.fill > target), key=score)[:1]
        for seed in sorted(below + above, key=score)[:SEEDS]:
            for k in knobs[1:]:
                if done(seed) or over_budget():
                    break
                seed = search(k, seed, GRID_FINE)
            best = min(best, seed, key=score)

    valid = [c.fill for c in cache.values() if c.valid and c.fill is not None]
    if not best.valid:
        best = evaluate(start)
    err = None if best.fill is None else best.fill - target
    reached = best.valid and err is not None and abs(err) <= tol

    def out_params(c: _Candidate) -> dict[str, float | int]:
        return {k: (int(c.values[k]) if specs[k].kind == "int" else c.values[k]) for k in knobs}

    def out_changed(c: _Candidate) -> list[str]:
        return [k for k in knobs if abs(c.values[k] - start[k]) > 1e-9]

    params, changed = out_params(best), out_changed(best)
    alternative = None
    clean = [c for c in cache.values() if c.valid and c.fill is not None and c.warnings == 0]
    if best.warnings > 0 and clean:
        alt = min(clean, key=lambda c: (round(abs(c.fill - target) / TIE), score(c)[-1]))
        alternative = {"fill_ratio": alt.fill, "params": out_params(alt), "changed": out_changed(alt)}
    if not valid:
        message = (
            "Keine gültige Einstellung gefunden: Jede Variante verletzt Regeln oder fällt auf Schalen zurück."
        )
    elif reached:
        message = f"Füllgrad {_fmt_pct(best.fill)} erreicht (Ziel {_fmt_pct(target)})"
    else:
        message = (
            f"Ziel {_fmt_pct(target)} nicht erreichbar; am nächsten {_fmt_pct(best.fill)} "
            f"(gültig gefunden {_fmt_pct(min(valid))} bis {_fmt_pct(max(valid))})"
        )
    if valid and changed:
        message += ": " + ", ".join(_fmt_value(best.values[k], specs[k]) for k in changed)
    if over_budget() and not reached:
        message += f" (Suche nach {budget_s:g} s abgebrochen)"
    return {
        "pattern": name,
        "target_fill": float(target),
        "fill_ratio": best.fill,
        "error": err,
        "reached": reached,
        "valid": best.valid,
        "warnings": best.warnings,
        "params": params,
        "knobs": knobs,
        "changed": changed,
        "range": [min(valid), max(valid)] if valid else None,
        "alternative": alternative,
        "evaluations": len(cache),
        "message": message,
        "timing_ms": round((time.perf_counter() - t0) * 1e3, 1),
    }


__all__ = ["fill_ratio", "solve_fill"]
