# Bahnpunkte in Grasshopper

RoboPrintIFC exportiert die Druckbahnen eines Laufs als CSV. Jede Zeile ist ein Wegpunkt eines
Druckrings, also genau ein Ziel, das auch das DRL-Programm anfährt. Das Skript
`roboprint_punkte.py` liest die Datei in Grasshopper als Datenbäume ein.

## Export

- **Viewer:** Schritt „Export“, Abschnitt „Punkte für Grasshopper“. Dort Koordinaten und Modul
  wählen (Standard: alle Module in Wandkoordinaten), dann „CSV herunterladen“. „Grasshopper-Skript“
  lädt das Skript.
- **Kommandozeile:** `python -m roboprint export-points <Laufordner> --frame L --out <Datei oder Ordner>`,
  optional `--part <ID>` (mehrfach möglich).
- **API:** `GET /api/export/points.csv?run_id=<run_id>&frame=L[&part_id=<ID>]`, Skript unter
  `GET /api/export/grasshopper.py`.

## Koordinaten

| Wahl | Frame | Bedeutung |
|---|---|---|
| Wand | L | Lage in der Wand: Ursprung an der min-Ecke der Wand, X entlang der Wand, Z oben. Alle Module zusammen ergeben die Wand. |
| Modul | P | Ursprung in der Mitte der Modulunterseite, Achsen wie die Wand. |
| Arbeitsplatz | W | Lage am Doosantisch in den Koordinaten von `workstations/doosantisch.stl`, Boden bei z = 0. |
| Roboter | B | Roboterbasis, identisch mit den `posx`-Zielen (`ref = DR_BASE`) im DRL-Programm. |

In P, W und B liegen mehrere Module übereinander, weil jedes am selben Druckplatz entsteht. Die
Gebäudelage (globale IFC-Koordinaten) gibt es noch nicht; aus L kommt man mit der Wandebene dorthin.

## Format

```
# RoboPrintIFC Bahnpunkte (Wegpunkte der Druckringe), Laengen in mm
# frame=L Wand: Ursprung an der min-Ecke der Wand, X entlang der Wand, Z oben
# run=job_fa944a7370f6 parts=100
x,y,z,part,strand,layer,ring,shell,kind
15.000,15.000,10.000,house_left_r0_c0,0,0,0,1,inner
```

- `x, y, z`: Lage der Düsenspitze (TCP) in mm. Sie liegt auf der Oberkante der Schicht; die
  unterste Schicht hat z = Schichthöhe.
- `part`: Modul. `layer`: Schicht ab 0 von unten. `ring`: Index des Rings im Modul, in
  Druckreihenfolge. `shell`: Schale (0 = außen). `kind`: Ringart (`outer`, `inner`, `hole`,
  `infill`, `web`, `outfill`).
- `strand`: Strang im Modul ab 0. Ein Strang wird ohne Absetzen und mit laufender Pumpe gedruckt.
  Zwei aufeinanderfolgende Ringe desselben Strangs verbindet ein gedruckter Verbinder als Gerade
  vom letzten Punkt des einen zum ersten Punkt des nächsten Rings. Leer bleibt das Feld bei Ringen,
  die der Plan nicht mehr druckt, weil das Modul nicht machbar ist.
- Geschlossene Ringe wiederholen am Ende ihren ersten Punkt.
- Die Düse steht beim Druck immer senkrecht. Ihre Drehung um die eigene Achse wählt der Planer, sie
  steht nur im DRL-Programm. Die CSV enthält deshalb keine Orientierung.
- Zeilen mit `#` sind Kopfzeilen. Nicht machbare Module nennt die dritte Zeile.

## Skript in Grasshopper

1. Rhino 8: Komponente **Script** (Python 3) auf die Leinwand ziehen. Rhino 7: **GhPython Script**.
2. Inhalt von `roboprint_punkte.py` hineinkopieren.
3. Eingang `x` in `path` umbenennen (Typ `str`), den zweiten Eingang entfernen. Eine Komponente
   **File Path** (Params > Input) mit der CSV anschließen.
4. Ausgänge anlegen und benennen: `points`, `rings`, `strands`, `kinds`, `shells`, `modules`, `frame`.

| Ausgang | Struktur | Inhalt |
|---|---|---|
| `points` | {Modul; Schicht; Ring} | Wegpunkte je Ring in Druckrichtung |
| `rings` | {Modul; Schicht} | Polylinie je Ring |
| `strands` | {Modul} | Polylinie je Strang samt Verbindern, in Druckreihenfolge |
| `kinds` | {Modul; Schicht} | Ringart je Ring |
| `shells` | {Modul; Schicht} | Schale je Ring |
| `modules` | Liste | Modul-IDs; der Index ist die erste Pfadstelle |
| `frame` | Text | Koordinatensystem laut Kopfzeile |

Ring j einer Schicht in `rings` gehört zum Zweig {Modul; Schicht; j} in `points`.

Eine ganze Wand mit 100 Modulen hat rund eine Million Punkte (etwa 60 MB). Wer nur ein Modul
braucht, exportiert besser nur dieses Modul.

## Ohne Skript

Die ersten drei Spalten sind x, y, z. Die Komponente **Read File** liefert die Zeilen. Nach
**Text Split** am Komma ergeben die ersten drei Einträge über **Construct Point** die Punkte;
die übrigen Spalten dienen zum Gruppieren. Die Kopfzeilen (`#` und `x,y,z,…`) vorher überspringen.
