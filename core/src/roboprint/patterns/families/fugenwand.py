"""Musterfamilie Fugenwand: Außenhaut aus geraden Feldern mit Sollbruchfugen (Outfill O2).

Vorbild ist das Foto `docs/muster/referenz/fugenwand-foto.jpg` (Nutzer-Nachtrag 18:20). Die
Außenhaut besteht aus geraden Feldern (`outfill`). An jeder Feldgrenze stoßen zwei Felder stumpf
aneinander: Ihre Enden biegen als Haken nach innen und berühren sich (Kontakt `joint`), die Raupe
läuft dort aber nicht durch. Das ist die Sollbruchstelle. Von jeder Fuge laufen zwei Schrägstege
(`web`) V-förmig nach innen zu Knoten (Kontakt `node`). Der Modulstoß ist selbst eine Fuge, die
Endkappe (`outfill`) schließt das Modul. Ausführliche Begründung, Skizzen und Kennzahlen:
`docs/muster/fugenwand.md`.

Topologie (je Schicht und Insel ein geschlossener Zug ohne Kreuzung)
====================================================================

Der Zug ist eine einfache geschlossene Kurve, die sich nur berührt. Die Zellen sind deshalb
abwechselnd „innen“ und „außen“: Das Dreieck über einem Feld ist innen (über die Außenhaut an das
Äußere grenzend), der Raum über einer Fuge ist außen (er hängt über den Fugenspalt am Äußeren).
Ein einziger Strang entsteht genau dann, wenn die Innenzellen über Berührstellen einen Baum bilden
und die Außenzellen ebenfalls. Daraus folgen die Varianten:

- `belt = True` (Gurt, Variante a/c): Vorschlag des Nutzers. Je Fuge eine Schleife
  Feld → Haken → Steg zum Knoten über der Feldmitte links → Gurtstück (`infill`) zum Knoten rechts →
  Steg zurück zur Fuge → Haken → nächstes Feld. Jede Fuge und jeder Knoten wird zweimal berührt;
  die beiden Besuche sind spiegelbildliche Haken, die nicht ineinandergreifen. Die Rückseite ist
  gleich gebaut, gespiegelt (`back_offset = gespiegelt`, durchgehende Sollbruchebene) oder um eine
  halbe Teilung versetzt. Vorder- und Rückgurt liegen bei y_m ∓ δ/2 und berühren sich auf ganzer
  Länge (Doppelgurt): Ein einzelner gemeinsamer Gurt ist unmöglich, weil jede Seite ihre
  Gurtstücke für die eigenen Schleifen braucht; zwei Gurte mit Abstand ließen eine Zelle über die
  ganze Modullänge offen.
- `belt = False` (Rautenkette, Variante b): An jeder Fuge hängt eine Raute (Fuge → linke Spitze in
  der Wandmitte → Spitze an der Gegenseite → rechte Spitze → Fuge). Die Rauten berühren sich an den
  Knoten in der Wandmitte („Knoten beider Seiten berühren sich“), ihre Spitze berührt das
  durchlaufende Feld der Gegenseite. Die Fugen der Rückseite liegen dabei **zwangsläufig** um eine
  halbe Teilung versetzt: Die Rautenkette mit gespiegelten Fugen ist als ein Strang unmöglich.
  Beweis: Die Raute über einer Fuge ist eine Außenzelle, die bis zur Gegenseite reicht. Hätte sie
  auf beiden Seiten einen Fugenspalt, wäre sie zweimal mit dem Äußeren verbunden (Kreis im
  Außenbaum) und der Zug zerfiele in zwei Stränge. Wird `gespiegelt` ohne Gurt gewählt, entsteht
  deshalb die Rautenkette (versetzt), und `meta["note"]` sagt das.

  Gegenprüfung (Einschränkung der Aussage): Gespiegelt **ohne durchgehenden Gurt** ist als ein Strang
  sehr wohl möglich, wenn die Zelle über einer Fuge nur bis zur Wandmitte reicht und dort die
  gespiegelte Zelle der Rückseite berührt („Knoten beider Seiten berühren sich“). Genau das ist
  Variante a: Ihr „Doppelgurt“ besteht aus den Deckeln dieser Trapezzellen (je Fuge das Gurtstück
  zwischen zwei Knoten), die sich über die Wand hinweg berühren. Unmöglich ist nur die Kombination
  gespiegelte Fugen + Raute über die ganze Wanddicke.

Geometrie
=========

Alle Bögen sind Kreise mit Radius r (`hook_radius_mm`, 0 = Eckradius = w); der Zug ist eine
Riemenfolge über Kreise (`_fugenwand_geom`), tangentenstetig, ohne Ecken. Ein Kontakt ist ein Paar
spiegelbildlicher Bögen, deren Extrempunkte den Mittellinienabstand δ = w − Überlappung haben
(`contact_overlap_mm`, Standard 1 mm, damit der Sehnenfehler ≤ 0,5 mm je Seite den Kontakt nicht
öffnet; erlaubt sind 0 … ε·w, bei w = 30 also 4,5 mm; größere Werte werden auf ε·w geklemmt,
`meta["adjusted"]` sagt das). Mit `joint_contact_mm`, `node_length_mm`, `apex_length_mm`
werden die Kontakte zu geraden Berührstrecken dieser Länge. `joint_gap_mm` > 0 setzt die
Fugenhaken auf w + Spalt auseinander (offene Fuge, kein Kontakt).

Einteilung: `fit_to_length(Modullänge, Feldlänge)` gibt eine ganze Zahl gleich langer Felder; ist
`web_angle_deg` > 0, folgt die Ziel-Feldlänge aus dem Stegwinkel (Gerade Fuge → Knoten). Ist die
Riemenfolge so nicht baubar oder nicht kreuzungsfrei (Wand zu dünn für die Haken), werden
schrittweise weniger, längere Felder versucht (`meta["fields_requested"]`); geht gar nichts,
liefert das Muster das Grundmuster `shell_chain` und `meta["pattern_fallback"]` nennt den Grund.

Wandberührung (`wall_contact`): In der Rautenkette liegen die äußeren Spitzen sonst bei F/4 vom
Modulende und berühren die Endkappe nicht (Spalt F/4 − w/2 − δ/2). Mit `wall_contact` folgt die
Teilung aus der Modullänge: m Rauten mit Teilung s = (L − w − δ)/m, Raute i bei
x0 + w/2 + δ/2 + (i + ½)·s, abwechselnd hinten und vorn. Die Spitzen benachbarter Rauten berühren
sich (Abstand δ) und die äußeren die Endkappen (Kontakt `shell`). m = round((L − w − δ)/(F/2)),
die Fugen einer Seite liegen 2·s auseinander. Mit Gurt setzt `wall_contact` die Endknoten an die
Endkappe (wie `end_node = Endkappe`). `meta["wall_gap_mm"]` nennt den freien Spalt zwischen den
Raupen an der linken und rechten Endkappe (negativ = Überlappung) in beiden Modi.

Kopfmodule (Abschrägung, S6): Das Muster ist schichtabhängig (`layer_invariant = False`). Trägt das
Teil eine Abschrägung (`ctx.sections`), plant `_fugenwand_kopf` den ganzen Teil aus dem
Vollquerschnitt: Fugen und Rauten an der Schrägseite in den Fugenlagen des Vollquerschnitts, die
Gegenseite ohne Fuge als Doppelring, darüber fallen Raupen nur weg (U-Formen wie `topologie`, ohne
Überhang). Prismatische Teile sind davon unberührt (gleicher Inselpfad wie `build_plan`).

Naht (M4): Der Zug ist geschlossen, Anfang = Ende. Er beginnt in der Mitte des Gurtstücks bzw.
Stegs mit dem größten Abstand zu Außen- und Stoßflächen (bei Gleichstand nächst der Modulmitte).
Der Materialpunkt des senkrechten Schichtwechsels liegt damit im Wandinneren auf einem Gurt bzw.
Steg, nie auf der Sichtfläche und nie am Modulstoß.
"""

from __future__ import annotations

import math
from collections import OrderedDict
from dataclasses import replace
from typing import Any

import numpy as np
from scipy.spatial import cKDTree
from shapely.geometry import LineString

from roboprint.patterns.families import _fugenwand_kopf as kopf
from roboprint.patterns.families._fugenwand_geom import (
    Chain,
    GeometryError,
    Piece,
    Pulley,
    arc_sweep_deg,
    loop_pieces,
    merge_pieces,
    tangent,
)
from roboprint.patterns.geometry import densify
from roboprint.patterns.layout import face_clearance, fit_to_length
from roboprint.patterns.registry import pattern
from roboprint.patterns.shells import shell_chain
from roboprint.patterns.types import Contact, IslandContext, IslandPlan, ParamSpec, Segment

OFFSETS = ("gespiegelt", "versetzt")
END_NODES = ("Endkappe", "Feldmitte")
#: Rechteckprüfung: Fläche der Insel / Fläche der Bounding-Box
RECT_TOL = 0.999
LABELS = {"outfill": "Außenhaut", "web": "Steg", "infill": "Gurt"}

PARAMS = [
    ParamSpec(
        "field_length_mm",
        "Feldlänge (Ziel)",
        300.0,
        "mm",
        120.0,
        2000.0,
        5.0,
        help="Außenstrang zwischen zwei Fugen; ganze Zahl Felder je Modul, Rest gleichmäßig verteilt",
    ),
    ParamSpec(
        "web_angle_deg",
        "Stegwinkel (0 = aus Feldlänge)",
        0.0,
        "°",
        0.0,
        80.0,
        1.0,
        help="Winkel Fuge → Knoten gegen die Wandachse; > 0 bestimmt die Ziel-Feldlänge",
    ),
    ParamSpec(
        "wall_contact",
        "Wandberührung an den Enden",
        False,
        "",
        kind="bool",
        help="Die äußeren Rauten bzw. Gurtknoten berühren die Endkappen; die Teilung folgt aus der "
        "Modullänge, alle anderen Regler bleiben frei",
    ),
    ParamSpec(
        "belt",
        "mit Gurt",
        False,
        "",
        kind="bool",
        help="mit: Schleife je Fuge mit Gurtstück (Doppelgurt); ohne: Rautenkette (Empfehlung)",
    ),
    ParamSpec(
        "back_offset",
        "Rückseite",
        "versetzt",
        "",
        kind="choice",
        choices=OFFSETS,
        help="Fugen der Rückseite gegenüber oder um eine halbe Teilung versetzt",
    ),
    ParamSpec(
        "end_node",
        "Knoten im Endfeld",
        "Endkappe",
        "",
        kind="choice",
        choices=END_NODES,
        help="Gurt: Knoten des Endfelds an der Endkappe (kleinere Endzelle) oder über der Feldmitte",
    ),
    ParamSpec("joint_gap_mm", "Fugenspalt (0 = stumpf)", 0.0, "mm", 0.0, 30.0, 0.5),
    ParamSpec("joint_contact_mm", "Kontaktlänge Fuge", 0.0, "mm", 0.0, 200.0, 5.0),
    ParamSpec("node_length_mm", "Knotenlänge", 0.0, "mm", 0.0, 200.0, 5.0),
    ParamSpec("apex_length_mm", "Kontaktlänge Rautenspitze", 0.0, "mm", 0.0, 200.0, 5.0),
    ParamSpec(
        "hook_radius_mm",
        "Radius an Fuge und Knoten (0 = Eckradius)",
        0.0,
        "mm",
        0.0,
        100.0,
        1.0,
        help="M6: hart ≥ w/2, Ziel ≥ w",
    ),
    ParamSpec(
        "contact_overlap_mm",
        "Sollüberlappung an Kontakten",
        1.0,
        "mm",
        0.0,
        4.5,
        0.1,
        help="Mittellinienabstand an Fuge und Knoten = w − Überlappung (0 … ε·w, mehr wird geklemmt)",
    ),
]


# --------------------------------------------------------------------------- Bausteine


class _Geo:
    """Maße eines rechteckigen Moduls (Frame P): Vorderseite y0, Rückseite y1."""

    def __init__(self, ctx: IslandContext, vals: dict[str, Any], radius: float | None = None):
        x0, y0, x1, y1 = ctx.region.bounds
        p = ctx.params
        self.x0, self.y0, self.x1, self.y1 = x0, y0, x1, y1
        self.w = w = p.w
        self.length = x1 - x0
        self.thickness = y1 - y0
        self.yf = y0 + w / 2.0
        self.yb = y1 - w / 2.0
        self.y2 = y0 + y1
        self.ym = self.y2 / 2.0
        self.rc = float(p.corner_radius)
        self.r = float(vals["hook_radius_mm"]) or self.rc
        if self.r <= 0:
            self.r = w
        if radius is not None:
            self.r = float(radius)
        # Sollüberlappung höchstens ε·w (M2): Der Regler reicht bis ε·30 = 4,5 mm, bei w < 30
        # wird geklemmt (Hinweis in meta["adjusted"])
        self.overlap_req = float(vals["contact_overlap_mm"])
        self.overlap = min(self.overlap_req, p.eps * w)
        self.delta = w - self.overlap
        gap = float(vals["joint_gap_mm"])
        self.dj = self.delta if gap <= 0 else w + gap
        self.kj = float(vals["joint_contact_mm"])
        self.kn = float(vals["node_length_mm"])
        self.ka = float(vals["apex_length_mm"])
        self.y_belt = self.ym - self.delta / 2.0

    def pair(self, x: float, y_lo: float, y_hi: float, sense: int, kind: str, tag: str) -> list[Pulley]:
        """Ein Kreis oder zwei übereinander (gerade Berührstrecke y_lo → y_hi)."""
        a = Pulley(x, y_lo, self.r, sense, kind, tag)
        if y_hi - y_lo < 1e-6:
            return [a]
        return [a, Pulley(x, y_hi, self.r, sense, kind, tag)]

    def joint(self, X: float, side: str) -> Chain:
        """Fugenhaken der Vorderseite: `left` = Ende des linken Felds (Kreis links der Fuge, nach
        oben), `right` = Anfang des rechten Felds (von oben kommend)."""
        y_lo = self.yf + self.r
        if side == "left":
            ps = self.pair(X - self.dj / 2 - self.r, y_lo, y_lo + self.kj, +1, "outfill", "joint")
        else:
            ps = self.pair(X + self.dj / 2 + self.r, y_lo, y_lo + self.kj, +1, "outfill", "joint")[::-1]
        return Chain(ps, ["outfill"] * (len(ps) - 1))

    def belt_node(self, M: float, side: str) -> Chain:
        """Gurtknoten der Vorderseite bei x = M. `right`: rechter Haken (Steg kommt von unten
        rechts, weiter auf dem Gurt nach +x); `left`: linker Haken (Gurt kommt von links, Steg
        geht nach unten links)."""
        y_hi = self.y_belt - self.r
        y_lo = y_hi - self.kn
        if side == "right":
            ps = self.pair(M + self.delta / 2 + self.r, y_lo, y_hi, -1, "web", "node")
        else:
            ps = self.pair(M - self.delta / 2 - self.r, y_lo, y_hi, -1, "web", "node")[::-1]
        return Chain(ps, ["web"] * (len(ps) - 1))

    def end_node_x(self, side: str) -> float:
        """Knoten eines halben Endfelds: berührt die Endkappe (Kontakt `shell`)."""
        if side == "left":
            return self.x0 + self.w / 2 + self.delta / 2
        return self.x1 - self.w / 2 - self.delta / 2

    def rhomb_vertex(self, N: float, side: str) -> Chain:
        """Seitliche Rautenspitze in der Wandmitte am Knoten N (Raute im Uhrzeigersinn)."""
        lo, hi = self.ym - self.kn / 2, self.ym + self.kn / 2
        if side == "left":  # linke Spitze der Raute rechts von N: von unten nach oben
            ps = self.pair(N + self.delta / 2 + self.r, lo, hi, -1, "web", "node")
        else:  # rechte Spitze der Raute links von N: von oben nach unten
            ps = self.pair(N - self.delta / 2 - self.r, lo, hi, -1, "web", "node")[::-1]
        return Chain(ps, ["web"] * (len(ps) - 1))

    def apex(self, X: float) -> Chain:
        """Rautenspitze an der Gegenseite (berührt deren Feld, Kontakt `shell`)."""
        y = self.yb - self.delta - self.r
        ps = [Pulley(X - self.ka / 2, y, self.r, -1, "web", "apex")]
        if self.ka > 1e-6:
            ps.append(Pulley(X + self.ka / 2, y, self.r, -1, "web", "apex"))
        return Chain(ps, ["web"] * (len(ps) - 1))


def _concat(parts: list[tuple[Chain, str]]) -> Chain:
    out = Chain([], [])
    for ch, link in parts:
        out = out.extend(ch, link)
    return out


def belt_face(g: _Geo, joints: list[float], nodes: list[float]) -> Chain:
    """Eine Seite mit Gurt (in Koordinaten der Vorderseite): je Fuge die Schleife
    Haken → Steg → Knoten → Gurt → Knoten → Steg → Haken. `nodes[i]` = Knoten über Feld i."""
    parts: list[tuple[Chain, str]] = []
    for j, X in enumerate(joints):
        loop = _concat(
            [
                (g.joint(X, "left"), ""),
                (g.belt_node(nodes[j], "right"), "web"),
                (g.belt_node(nodes[j + 1], "left"), "infill"),
                (g.joint(X, "right"), "web"),
            ]
        )
        parts.append((loop, "outfill"))
    return _concat(parts)


def rhomb_face(
    g: _Geo, joints: list[float], half: float, halves: list[tuple[float, float]] | None = None
) -> Chain:
    """Eine Seite der Rautenkette: an jeder Fuge X eine Raute mit Spitzen bei X ± half
    (`halves`: linke und rechte halbe Breite je Raute)."""
    parts: list[tuple[Chain, str]] = []
    for k, X in enumerate(joints):
        hl, hr = halves[k] if halves is not None else (half, half)
        loop = _concat(
            [
                (g.joint(X, "left"), ""),
                (g.rhomb_vertex(X - hl, "left"), "web"),
                (g.apex(X), "web"),
                (g.rhomb_vertex(X + hr, "right"), "web"),
                (g.joint(X, "right"), "web"),
            ]
        )
        parts.append((loop, "outfill"))
    return _concat(parts)


def _nodes(g: _Geo, bounds: list[float], full: float, at_cap: bool) -> list[float]:
    """Knoten je Feld: Feldmitte. Endfelder bekommen den Knoten an der Endkappe (der Knotenhaken
    berührt die Kappe, Kontakt `shell`), wenn `at_cap` gilt oder das Endfeld kürzer als 0,75 der
    Teilung ist (versetzte Seite: Ein Knoten über der Mitte eines halben Felds läge links vom
    Fugenhaken)."""
    out = []
    last = len(bounds) - 2
    for i, (a, b) in enumerate(zip(bounds[:-1], bounds[1:], strict=True)):
        cap = at_cap or b - a < 0.75 * full
        if cap and i == 0:
            out.append(g.end_node_x("left"))
        elif cap and i == last:
            out.append(g.end_node_x("right"))
        else:
            out.append(0.5 * (a + b))
    return out


# --------------------------------------------------------------------------- Aufbau


def layout(g: _Geo, vals: dict[str, Any], n: int, F: float) -> tuple[Chain, Chain, dict[str, Any]]:
    """Vorder- und Rückseite (Rückseite schon gespiegelt und rückwärts) für n Felder der Länge F."""
    front_j = [g.x0 + k * F for k in range(1, n)]
    belt = bool(vals["belt"])
    offset = vals["back_offset"] == "versetzt"
    info: dict[str, Any] = {"variant": "gurt" if belt else "raute"}
    if belt:
        back_j = [g.x0 + (k - 0.5) * F for k in range(1, n + 1)] if offset else list(front_j)
        fb = [g.x0, *front_j, g.x1]
        bb = [g.x0, *back_j, g.x1]
        at_cap = vals["end_node"] == "Endkappe" or bool(vals["wall_contact"])
        nf, nb = _nodes(g, fb, F, at_cap), _nodes(g, bb, F, at_cap)
        front = belt_face(g, front_j, nf)
        back = belt_face(g, back_j, nb)
        info.update(nodes_front_x=nf, nodes_back_x=nb)
        info["variant"] = "gurt_versetzt" if offset else "gurt_gespiegelt"
        # maßgeblich ist je Ende der Knoten, der weiter von der Endkappe entfernt ist
        ends = (max(nf[0], nb[0]), min(nf[-1], nb[-1]))
    else:
        back_j = [g.x0 + (k - 0.5) * F for k in range(1, n + 1)]
        front = rhomb_face(g, front_j, F / 4)
        back = rhomb_face(g, back_j, F / 4)
        _rhomb_note(info, offset)
        info["nodes_x"] = sorted([X - F / 4 for X in front_j] + [X + F / 4 for X in front_j])
        ends = (back_j[0] - F / 4, back_j[-1] + F / 4)
    info.update(joints_front_x=front_j, joints_back_x=back_j, wall_gap_mm=wall_gaps(g, ends))
    return front, back.mirrored_reversed(g.y2), info


def _rhomb_note(info: dict[str, Any], offset: bool) -> None:
    if not offset:
        info["note"] = (
            "Rautenkette mit gespiegelten Fugen ist als ein Strang unmöglich (siehe Docstring); "
            "gebaut wird die Rautenkette mit um F/2 versetzter Rückseite. Gespiegelte Fugen "
            "gibt es mit Gurt (Variante a)"
        )


def wall_gaps(g: _Geo, ends: tuple[float, float]) -> list[float]:
    """Freier Spalt zwischen den Raupen der äußeren Spitzen bzw. Knoten (Mitte bei `ends`, äußerster
    Punkt δ/2 weiter innen) und der linken bzw. rechten Endkappe; negativ = Überlappung."""
    left = ends[0] + g.delta / 2 - (g.x0 + g.w / 2) - g.w
    right = (g.x1 - g.w / 2) - (ends[1] - g.delta / 2) - g.w
    return [round(left, 2), round(right, 2)]


def rhomb_count(g: _Geo, field_mm: float) -> int:
    """Rautenzahl mit Wandberührung für die Ziel-Feldlänge (Teilung ≈ Feldlänge / 2)."""
    return max(1, int(round((g.length - g.w - g.delta) / (field_mm / 2.0))))


def wall_layout(g: _Geo, vals: dict[str, Any], m: int) -> tuple[Chain, Chain, dict[str, Any]]:
    """Rautenkette mit Wandberührung: m Rauten mit Teilung s = (L − w − δ)/m, abwechselnd hinten
    und vorn; die äußeren Spitzen berühren die Endkappen (siehe Modul-Docstring).

    Die äußere Hälfte der Endrauten ist mindestens so breit, dass der erste Fugenhaken mit vollem
    Radius hinter den Eckbogen passt (Haken ≥ Ecke + 1 mm); sonst müsste der Hakenradius sinken
    (M6-Warnungen). Dann ist die Endraute unsymmetrisch und die übrigen rücken enger."""
    avail = g.length - g.w - g.delta
    h_min = g.rc + g.r + g.dj / 2 - g.delta / 2 + 1.0
    s = avail / m
    he = s / 2
    if m == 1:
        he = avail / 2
    elif he < h_min:
        he = h_min
        s = (avail - 2 * he) / (m - 1)
    xs = [g.x0 + g.w / 2 + g.delta / 2 + he + i * s for i in range(m)]
    halves = [(he if i == 0 else s / 2, he if i == m - 1 else s / 2) for i in range(m)]
    front_j, back_j = xs[1::2], xs[0::2]
    front = rhomb_face(g, front_j, s / 2, halves[1::2])
    back = rhomb_face(g, back_j, s / 2, halves[0::2])
    ends = (xs[0] - he, xs[-1] + he)
    info: dict[str, Any] = {"variant": "raute", "wall_contact": True, "rhombs": m}
    _rhomb_note(info, vals["back_offset"] == "versetzt")
    info.update(
        rhomb_spacing_mm=round(s, 3),
        end_rhomb_half_mm=round(he, 3),
        nodes_x=[0.5 * (a + b) for a, b in zip(xs[:-1], xs[1:], strict=True)],
        end_contacts_x=list(ends),
        joints_front_x=front_j,
        joints_back_x=back_j,
        wall_gap_mm=wall_gaps(g, ends),
    )
    return front, back.mirrored_reversed(g.y2), info


def assemble(g: _Geo, front: Chain, back: Chain) -> tuple[list[Pulley], list[str]]:
    """Geschlossene Riemenfolge: Ecke vorn links, Vorderseite, Ecken rechts (Endkappe), Rückseite,
    Ecke hinten links (Endkappe links schließt den Zug)."""
    rc, w = g.rc, g.w
    fl = Pulley(g.x0 + w / 2 + rc, g.yf + rc, rc, +1, "outfill", "corner")
    fr = Pulley(g.x1 - w / 2 - rc, g.yf + rc, rc, +1, "outfill", "corner")
    br = Pulley(g.x1 - w / 2 - rc, g.yb - rc, rc, +1, "outfill", "corner")
    bl = Pulley(g.x0 + w / 2 + rc, g.yb - rc, rc, +1, "outfill", "corner")
    ch = Chain([fl], [])
    ch = ch.extend(front, "outfill")
    ch = ch.extend(Chain([fr, br], ["outfill"]), "outfill")
    ch = ch.extend(back, "outfill")
    ch = ch.extend(Chain([bl], []), "outfill")
    return ch.pulleys, [*ch.links, "outfill"]


def _seam_rotate(pieces: list[Piece], g: _Geo, region: Any, bounds: Any) -> tuple[list[Piece], dict]:
    """Zug so drehen, dass er in der Mitte des Gurtstücks (sonst Stegs) mit dem größten Freiabstand
    zu Außen- und Stoßflächen beginnt (Gleichstand ± 0,5 mm: nächst der Modulmitte)."""
    cand = [
        k
        for k, pc in enumerate(pieces)
        if pc.pulley is None and pc.kind in ("infill", "web") and pc.length > 2 * g.w / 3
    ]
    if not cand:
        cand = [k for k, pc in enumerate(pieces) if pc.length > 1.0]
    mids = np.array([0.5 * (pieces[k].points[0] + pieces[k].points[-1]) for k in cand])
    belt_first = np.array([0 if pieces[k].kind == "infill" else 1 for k in cand])
    clr = face_clearance(mids, region, bounds, g.w)
    xc = 0.5 * (g.x0 + g.x1)
    score = [(belt_first[i], -round(clr[i] * 2) / 2, abs(mids[i][0] - xc)) for i in range(len(cand))]
    best = min(range(len(cand)), key=lambda i: score[i])
    k = cand[best]
    pc = pieces[k]
    s = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(pc.points, axis=0), axis=1))])
    half = s[-1] / 2
    m = pc.points[0] + (pc.points[-1] - pc.points[0]) * 0.5
    i = int(np.searchsorted(s, half))
    a = Piece(pc.kind, np.vstack([pc.points[:i], m]), None, pc.tag)
    b = Piece(pc.kind, np.vstack([m, pc.points[i:]]), None, pc.tag)
    rotated = [b, *pieces[k + 1 :], *pieces[:k], a]
    seam = [round(float(m[0]), 3), round(float(m[1]), 3)]
    info = {"seam": seam, "clearance_mm": round(float(clr[best]), 2)}
    return rotated, info


def check_loop(segs: list[tuple[str, np.ndarray]], w: float, eps: float) -> str | None:
    """Schnelle Selbstprüfung des Zugs (vor der Metrik): einfach (kein Selbstschnitt) und kein
    Punktpaar mit Bogenlängenabstand > 2·w näher als (1 − ε)·w. Rückgabe: Fehlertext oder None."""
    pts = np.vstack([segs[0][1]] + [s[1][1:] for s in segs[1:]])
    if not LineString(pts).is_simple:
        return "Selbstschnitt"
    d = densify(pts, 2.0)
    arc = np.concatenate([[0.0], np.cumsum(np.linalg.norm(np.diff(d, axis=0), axis=1))])
    total = arc[-1]
    pairs = cKDTree(d).query_pairs((1 - eps) * w - 0.5, output_type="ndarray")
    if len(pairs):
        sep = np.abs(arc[pairs[:, 1]] - arc[pairs[:, 0]])
        sep = np.minimum(sep, total - sep)
        bad = sep > 2 * w
        if np.any(bad):
            q = pairs[bad][0]
            return f"Stränge zu nah bei ({d[q[0]][0]:.0f}, {d[q[0]][1]:.0f})"
    return None


def _contacts(g: _Geo, info: dict[str, Any], segs: list[Segment]) -> list[Contact]:
    """Deklarierte Kontakte (Absicht): Fugen, Knoten, Rautenspitzen."""
    out: list[tuple[str, tuple[float, float]]] = []
    yj = g.yf + g.r + g.kj / 2
    if g.dj <= g.w:
        out += [("joint", (X, yj)) for X in info["joints_front_x"]]
        out += [("joint", (X, g.y2 - yj)) for X in info["joints_back_x"]]
    if info["variant"].startswith("gurt"):
        yn = g.y_belt - g.r - g.kn / 2
        for key, mirror in (("nodes_front_x", False), ("nodes_back_x", True)):
            xs = info[key]
            for x in xs[1:-1]:
                out.append(("node", (x, g.y2 - yn if mirror else yn)))
            for x in (xs[0], xs[-1]):
                if abs(x - g.end_node_x("left")) < 1e-6 or abs(x - g.end_node_x("right")) < 1e-6:
                    out.append(("shell", (x, g.y2 - yn if mirror else yn)))
    else:
        out += [("node", (x, g.ym)) for x in info["nodes_x"]]
        out += [("shell", (x, g.ym)) for x in info.get("end_contacts_x", [])]
        ya = g.yb - g.delta / 2
        out += [("shell", (X, ya)) for X in info["joints_front_x"]]
        out += [("shell", (X, g.y2 - ya)) for X in info["joints_back_x"]]
    res = []
    for kind, at in out:
        q = np.array(at)
        dist = [float(np.min(np.linalg.norm(s.points - q, axis=1))) for s in segs]
        i, j = sorted(np.argsort(dist)[:2].tolist()) if len(segs) > 1 else (0, 0)
        res.append(Contact(kind, at, 0.0, (int(i), int(j)), g.delta))
    return res


def _is_rect(region: Any) -> bool:
    return len(region.interiors) == 0 and region.area >= RECT_TOL * region.envelope.area


#: Radiusstufen für Haken an Fuge und Knoten, falls der Zielradius nicht passt (hart ≥ w/2, M6)
RADIUS_STEPS = (1.0, 0.9, 0.8, 0.7, 0.6, 0.5)


def leg_angle_deg(g: _Geo, belt: bool, F: float) -> float:
    """Tatsächlicher Winkel des Stegs Fuge → Knoten (innere Tangente der beiden Haken) für
    Feldlänge F, ohne Knoten an der Endkappe. NaN, wenn es die Tangente nicht gibt."""
    X = g.x0 + F
    a = g.joint(X, "left").pulleys[-1]
    if belt:
        b = g.belt_node(X - F / 2, "right").pulleys[0]
    else:
        b = g.rhomb_vertex(X - F / 4, "left").pulleys[0]
    try:
        s, e = tangent(a, b)
    except GeometryError:
        return math.nan
    v = e - s
    return math.degrees(math.atan2(abs(v[1]), abs(v[0])))


def field_for_angle(g: _Geo, belt: bool, angle_deg: float) -> tuple[float, float]:
    """Feldlänge, bei der der Steg den Winkel `angle_deg` hat (Bisektion; der Winkel fällt mit
    wachsender Feldlänge). Ist der Winkel mit diesen Haken nicht erreichbar, die Feldlänge des
    steilsten baubaren Stegs. Rückgabe (Feldlänge, erreichter Winkel)."""
    k = 2.0 if belt else 4.0
    lo = k * (g.dj / 2 + g.delta / 2 + 2 * g.r) + 1.0
    hi = max(4.0 * g.length, 4000.0)
    while math.isnan(leg_angle_deg(g, belt, lo)) and lo < hi:
        lo *= 1.05
    if leg_angle_deg(g, belt, lo) <= angle_deg:
        return lo, leg_angle_deg(g, belt, lo)
    for _ in range(50):
        mid = 0.5 * (lo + hi)
        if leg_angle_deg(g, belt, mid) > angle_deg:
            lo = mid
        else:
            hi = mid
    return hi, leg_angle_deg(g, belt, hi)


def _attempt(
    ctx: IslandContext, g: _Geo, vals: dict[str, Any], n: int, wall: bool = False
) -> tuple[Any, str]:
    """Ein Bauversuch mit n Feldern (`wall`: n Rauten mit Wandberührung): (IslandPlan-Teile, "")
    oder (None, Grund)."""
    p = ctx.params
    try:
        if wall:
            front, back, info = wall_layout(g, vals, n)
            F = 2.0 * info["rhomb_spacing_mm"]
        else:
            F = g.length / n
            front, back, info = layout(g, vals, n, F)
        pulleys, links = assemble(g, front, back)
        pieces = loop_pieces(pulleys, links, p.chord_tol_mm, p.step_mm)
    except GeometryError as e:
        return None, str(e)
    if max((arc_sweep_deg(pc) for pc in pieces), default=0.0) > 300.0:
        return None, "Bogen über 300°: Haken passen nicht zwischen Außenhaut und Knoten"
    pieces, seam = _seam_rotate(pieces, g, ctx.region, ctx.part_bounds)
    merged = merge_pieces(pieces)
    err = check_loop(merged, p.w, p.eps)
    if err:
        return None, err
    return (F, info, pieces, seam, merged), ""


def build_plan(ctx: IslandContext, vals: dict[str, Any]) -> IslandPlan:
    """Inselpfad der Fugenwand (siehe Modul-Docstring) oder Rückfall auf das Grundmuster.

    Reihenfolge der Versuche: gewünschte Felderzahl mit Zielradius, dann mit kleineren Radien
    (RADIUS_STEPS, bis w/2: nur M6-Warnungen), dann weniger Felder. Die Feldlänge ist die
    funktionale Größe (Fugenabstand), der Radius nur ein Druckziel."""
    p = ctx.params
    if not _is_rect(ctx.region):
        plan = shell_chain(ctx)
        plan.meta["pattern_fallback"] = "Querschnitt ist kein Rechteck: Grundmuster"
        return plan
    g0 = _Geo(ctx, vals)
    belt = bool(vals["belt"])
    target = float(vals["field_length_mm"])
    ang = float(vals["web_angle_deg"])
    angle_info: dict[str, Any] = {}
    if ang > 0:
        target, reached = field_for_angle(g0, belt, ang)
        angle_info = {"web_angle_target_deg": ang, "web_angle_reached_deg": round(reached, 1)}
    n_min = 2 if belt else 1
    fit = fit_to_length(g0.length, target, min_count=n_min)
    # Wandberührung der Rautenkette: gezählt werden Rauten statt Felder
    wall = bool(vals["wall_contact"]) and not belt
    start = rhomb_count(g0, target) if wall else fit.count
    radii = sorted({max(g0.r * k, p.w / 2) for k in RADIUS_STEPS}, reverse=True)
    reason = ""
    for n in range(start, n_min - 1, -1):
        for r in radii:
            g = _Geo(ctx, vals, r)
            res, why = _attempt(ctx, g, vals, n, wall)
            if res is None:
                reason = reason or why
                continue
            return _finish(ctx, g, g0, fit, n, res, angle_info, reason, start)
    plan = shell_chain(ctx)
    plan.meta["pattern_fallback"] = f"Fugenwand nicht baubar: {reason}"
    return plan


def _wall_fit(g: _Geo, F: float, target: float, joints: list[float]) -> dict[str, Any]:
    """Einteilung der Vorderseite mit Wandberührung im Format von `FitResult.to_dict`: Feldlänge
    zwischen zwei Fugen 2·s, die Endfelder sind kürzer (Fugenlagen in `positions_mm`)."""
    pos = [0.0, *(x - g.x0 for x in joints), g.length]
    return {
        "count": len(pos) - 1,
        "length_mm": round(F, 3),
        "total_mm": round(g.length, 3),
        "target_mm": target,
        "deviation_mm": round(F - target, 3),
        "positions_mm": [round(x, 3) for x in pos],
    }


def _finish(ctx, g, g0, fit, n, res, angle_info, reason, start) -> IslandPlan:  # noqa: ANN001
    p = ctx.params
    F, info, pieces, seam, merged = res
    segs = [Segment(k, 0 if k == "outfill" else p.shells, pts, False, LABELS[k]) for k, pts in merged]
    wall = bool(info.get("wall_contact"))
    if wall:
        used = _wall_fit(g, F, fit.target_mm, info["joints_front_x"])
    else:
        used = fit_to_length(g.length, F, min_count=n, max_count=n).to_dict()
    legs = [pc for pc in pieces if pc.pulley is None and pc.kind == "web" and pc.length > 1.0]
    angles = [abs(math.degrees(math.atan2(*(pc.points[-1] - pc.points[0])[::-1]))) % 180 for pc in legs]
    meta = {
        **info,
        **angle_info,
        "fit": used,
        "fields_requested": fit.count,
        "field_length_mm": round(F, 3),
        "hook_radius_mm": round(g.r, 3),
        "contact_distance_mm": round(g.delta, 3),
        "joint_distance_mm": round(g.dj, 3),
        "web_angle_deg": sorted({round(min(a, 180 - a), 1) for a in angles}),
        "web_length_mm": sorted({round(pc.length, 1) for pc in legs}),
        "belt_length_mm": sorted(
            {round(pc.length, 1) for pc in pieces if pc.kind == "infill" and pc.pulley is None}
        ),
        **seam,
    }
    notes = []
    if wall:
        meta["rhombs_requested"] = start
    if n != start:
        unit = "Rauten" if wall else "Felder"
        notes.append(f"{start} {unit} nicht baubar; {n} {unit}")
    if g.overlap < g.overlap_req - 1e-9:
        notes.append(f"Sollüberlappung {g.overlap_req:g} mm > ε·w; {g.overlap:g} mm")
    if g.r < g0.r - 1e-9:
        notes.append(f"Hakenradius {g0.r:g} mm passt nicht; {g.r:g} mm")
    if notes:
        meta["adjusted"] = "; ".join(notes) + (f" (Grund: {reason})" if reason else "")
    return IslandPlan(segs, _contacts(g, info, segs), meta)


#: Inselpfade des prismatischen Falls je (Insel, Teil-Bounding-Box, Parameter): Das Muster ist
#: schichtabhängig registriert (Kopfmodule), gleiche Inseln werden trotzdem nur einmal gerechnet
_ISLANDS: OrderedDict[tuple, IslandPlan] = OrderedDict()


def _prismatic(ctx: IslandContext, vals: dict[str, Any]) -> IslandPlan:
    key = (ctx.region.wkb, tuple(ctx.part_bounds), ctx.params)
    plan = _ISLANDS.get(key)
    if plan is None:
        plan = build_plan(ctx, vals)
        _ISLANDS[key] = plan
        while len(_ISLANDS) > 256:
            _ISLANDS.popitem(last=False)
    return plan


@pattern(
    "fugenwand",
    role="full",
    label="Fugenwand (Sollbruchstellen)",
    params=PARAMS,
    description=(
        "Gerade Außenfelder mit stumpfen Fugen, V-Stege zu Knoten, wahlweise Doppelgurt oder "
        "Rautenkette; ein geschlossener Strang je Schicht, senkrechter Schichtwechsel im Wandinneren. "
        "Kopfmodule mit Abschrägung: Fugen an der Schrägseite, darüber U-Formen ohne Überhang."
    ),
    layer_invariant=False,
    fill_params=("field_length_mm", "node_length_mm", "apex_length_mm"),
)
def build(ctx: IslandContext) -> IslandPlan:
    """Prismatischer Querschnitt: `build_plan` (unverändert, je Insel einmal gerechnet). Trägt das
    Teil eine Abschrägung (Kopfmodul), plant `_fugenwand_kopf` den ganzen Teil aus dem
    Vollquerschnitt; ist das nicht baubar, übernimmt die Abschrägungslösung von `topologie`."""
    vals = {s.name: ctx.param(s.name) for s in PARAMS}
    res = kopf.build_island(ctx, vals, lambda region: build_plan(replace(ctx, region=region), vals))
    return _prismatic(ctx, vals) if res is None else res
