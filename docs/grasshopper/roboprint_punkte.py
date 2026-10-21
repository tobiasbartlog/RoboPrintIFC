# -*- coding: utf-8 -*-
"""RoboPrintIFC: Bahnpunkte (CSV) in Grasshopper einlesen.

Für die Script-Komponente in Rhino 8 (Python 3) und die GhPython-Komponente in Rhino 7
(IronPython 2.7). Anleitung: docs/grasshopper/README.md.

Eingang
    path     Pfad zur CSV aus RoboPrintIFC (Export, „Punkte für Grasshopper“), z. B. über
             Params > Input > File Path

Ausgänge (Längen in mm, im Koordinatensystem der Datei, siehe `frame`)
    points   Baum {Modul; Schicht; Ring}: Wegpunkte je Ring in Druckrichtung
    rings    Baum {Modul; Schicht}: Polylinie je Ring, geschlossene Ringe sind geschlossen
    strands  Baum {Modul}: Polylinie je Strang samt Verbindern, in Druckreihenfolge
    kinds    Baum {Modul; Schicht}: Ringart je Ring (outer, inner, hole, infill, web, outfill)
    shells   Baum {Modul; Schicht}: Schale je Ring (0 = außen)
    modules  Liste der Modul-IDs; der Index ist die erste Stelle der Pfade
    frame    Koordinatensystem laut Kopfzeile der Datei

Ring j einer Schicht in `rings` gehört zum Zweig {Modul; Schicht; j} in `points`.
"""

import io

import Rhino.Geometry as rg
from Grasshopper import DataTree
from Grasshopper.Kernel.Data import GH_Path
from System import Array

TOL = 1e-6  # mm; doppelte Punkte (Verbinder der Länge 0) fallen aus den Polylinien


def gh_path(*idx):
    return GH_Path(Array[int](list(idx)))


def read_csv(csv_path):
    """(Kopfzeilen, Zeilen); Zeilen als Listen der Spalten x,y,z,part,strand,layer,ring,shell,kind."""
    header, rows = [], []
    with io.open(csv_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if not line:
                continue
            if line.startswith("#"):
                header.append(line[1:].strip())
            elif not line.startswith("x,"):
                rows.append(line.split(","))
    return header, rows


def collect(rows):
    """Module in Dateireihenfolge; je Modul die Ringe in Druckreihenfolge."""
    ids, by_id = [], {}
    for c in rows:
        part = c[3]
        mod = by_id.get(part)
        if mod is None:
            mod = {"rings": {}, "order": []}
            by_id[part] = mod
            ids.append(part)
        ring = int(c[6])
        r = mod["rings"].get(ring)
        if r is None:
            r = {"strand": c[4], "layer": int(c[5]), "shell": int(c[7]), "kind": c[8], "pts": []}
            mod["rings"][ring] = r
            mod["order"].append(ring)
        r["pts"].append(rg.Point3d(float(c[0]), float(c[1]), float(c[2])))
    return ids, [[by_id[i]["rings"][k] for k in by_id[i]["order"]] for i in ids]


def polyline(pts):
    pl = rg.Polyline()
    for p in pts:
        if pl.Count == 0 or p.DistanceTo(pl[pl.Count - 1]) > TOL:
            pl.Add(p)
    return rg.PolylineCurve(pl) if pl.Count > 1 else None


def build(mods):
    points, rings, strands = DataTree[object](), DataTree[object](), DataTree[object]()
    kinds, shells = DataTree[object](), DataTree[object]()
    for m, mod_rings in enumerate(mods):
        n_layers = 1 + max(r["layer"] for r in mod_rings)
        per_layer = [[] for _ in range(n_layers)]
        for r in mod_rings:
            per_layer[r["layer"]].append(r)
        for layer, layer_rings in enumerate(per_layer):
            p = gh_path(m, layer)
            rings.EnsurePath(p)
            for j, r in enumerate(layer_rings):
                rings.Add(polyline(r["pts"]), p)
                kinds.Add(r["kind"], p)
                shells.Add(r["shell"], p)
                pj = gh_path(m, layer, j)
                for pt in r["pts"]:
                    points.Add(pt, pj)
        # Stränge: aufeinanderfolgende Ringe mit gleicher Strangnummer, verbunden in Druckreihenfolge
        chain, current = [], None
        for r in mod_rings + [{"strand": None, "pts": []}]:
            if r["strand"] != current:
                if chain:
                    strands.Add(polyline(chain), gh_path(m))
                chain, current = [], r["strand"]
            if r["strand"]:
                chain.extend(r["pts"])
    return points, rings, strands, kinds, shells


points = rings = strands = kinds = shells = modules = frame = None
if path:
    _header, _rows = read_csv(path)
    modules, _mods = collect(_rows)
    points, rings, strands, kinds, shells = build(_mods)
    frame = next((h for h in _header if h.startswith("frame=")), None)
