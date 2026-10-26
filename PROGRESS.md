Herzschlag: 2026-10-20T17:40:00+02:00 · Session: Cloud (verify Strang) · Phase: P6, Strang mit Verbindern, Cloud-verify G1–G8 grün

# PROGRESS — Nachtlauf v2

Ablauf und Regeln stehen in `spec/NACHTLAUF.md`, die Gates in `spec/SPEC.md` §11.

## Gate-Stand

| Gate | Status | Kennzahl | Stand |
|---|---|---|---|
| G1 Kinematik | grün | 2000 FK + 2000 IK gegen Pinocchio | P0 Ende |
| G2 Kollision | grün | 500 Posen; d_rp ≥ 0,5 mm unter d_coal, |Δ| ≤ 4,3 mm (beide ≥ 0) | P1 A1.4 |
| G3 Referenzmodul S1 | grün | d_min 10,83 mm; 0 coll/unreach; 1 Strang, 79 Verbinder ≤ 3·10⁻¹² mm neben der Geraden; Orakel d_min_lb 11,85 mm | Cloud-verify Strang 20.10. |
| G4 Beispiel-IFC S2 + S3 | grün | S2 172 Module machbar, je Vertreter 1 Strang; S3 70 464 Kollisionen bestätigt | Cloud-verify Strang 20.10. |
| G5 DRL | grün | fake_drcf S1 + S2 16,7 s inkl. Pumpen-/Haltregeln je Strang | Cloud-verify Strang 20.10. |
| G6 Viewer | grün | e2e 52,5 s, Screenshots mit Druckstand nach Fortschritt und Legende „Verbinder“ | Cloud-verify Strang 20.10. |
| G7 Laufzeit | grün | S1 23,6 s, S2 91,4 s | Cloud-verify Strang 20.10. |
| G8 Qualität | grün | ruff, pytest core, web lint/typecheck/test | Cloud-verify Strang 20.10. |

## Ausgangslage (Vorbereitung 2026-10-18)

Diagnose von v1 durch sechs Review-Agenten, Kurzfassung:

- **Zerlegung:** 0 von 12 Modulen und 0 von 8 Abschnitten kollisionsfrei.
- **Ursachen:**
  - J3-Grenze im falschen Gelenksystem geprüft.
  - IK-Zweig nur aus dem Seed gewählt.
  - Zerlegung standardmäßig ohne Kollisionsprüfung.
  - Gierfreiheit um die Düse nie genutzt.
- **Gegenprobe:** Mit korrekter Grenze und natürlichem Zweig ist ein Modul 600 × 906 mm frei
  (d_min 0,09 mm). Das Problem ist also lösbar.
- **Kollisionsanzeige:**
  - Fünf getrennte Zeitabbildungen im Viewer.
  - Druckstand ausgeblendet.
  - Eingefrorene unerreichbare Posen als rot gewertet.
  - Boden der untersten Reihe und Tisch fehlen als Hindernis.
- **DRL:**
  - ZYZ-Fehler bei B ≈ 180°: Düse um 180° verdreht.
  - AO-Kanäle 0/1/2 statt 1/2.
  - `movej(posx)` ohne `sol`.
  - `radius = 0`, also Stopp an jedem Punkt.
  - Totzeit nicht im Programm.
  - Globale IFC-Koordinaten.
- Details: `docs/doosan-drl.md`, `docs/ux-leitbild.md`, SPEC §12.

## Gate-Einwände

(Belege, falls ein Gate nach Ansicht eines Agenten falsch ist. Die Entscheidung trifft der Nutzer.)

- **G2 bei Durchdringung (Orakel A0.2, vor LOCKED übernommen):** Für sich durchdringende nichtkonvexe Meshes ist die
  Eindringtiefe nicht eindeutig. Das Orakel liefert eine Unterschranke aus Mesh-Ecken im anderen Solid. G2 verlangt
  dort d_rp ≤ 1 mm (statt d_rp ≤ d_coal + 1 mm) und gleiches Vorzeichen bei |d| > 12 mm. Das ist eine bewusste
  Lockerung gegenüber dem Wortlaut von SPEC §11 G2 nur für Kollisionsposen; der Nutzer sollte sie bestätigen.
- **Paar base_link ↔ link_2 (SPEC §5.1, Glied i ↔ j ≥ i+2):** Auf den Roh-Meshes konstant 33,2 mm < d_target 50 mm.
  Jedes Sample ist damit höchstens `warn`, nie `ok`. G3 (d ≥ d_hard = 10 mm) bleibt erreichbar. Vorschlag: Paar
  ausnehmen oder d_target nur gegen Umgebungshindernisse anwenden (Nutzerentscheidung).
- **Blending vs. Bahntreue:** r_blend = 2 mm schneidet eine 90°-Ecke um ~0,83 mm; G3 erlaubt 0,5 mm Bahnabweichung.
  Die geprüfte Trajektorie modelliert kein Blending (movel bis zum Punkt), am Gerät weicht die Bahn an Ecken also bis
  ~0,8 mm ab. Kein Gate-Fehler, aber eine Lücke zwischen Prüfung und Gerät.

- **Aus der Gegenprüfung A2.4 (`docs/gegenpruefung-a2-4.md`), Prüfer seit LOCKED nicht änderbar:**
  - Schichtreihenfolge prüft kein Gate (M4: Schicht 1 vor Schicht 0 besteht beide Prüfer).
  - Freizone Düsenspitze ↔ Druckstand gilt auch im Travel (M7: TCP 5 mm im Material besteht). S1 hält ≥ 29,9 mm.
  - SPEC §5.1 prüft Düsenspitze ↔ Glieder nicht (Pose (0,0,90,0,−145,150)°: Düse 6,4 mm in link_4, Status `warn`).
    In S1 ≥ 165 mm.
  - Im S1-Modus fehlen Abgleich Teil ↔ Szenario, Tischfläche, Druck außerhalb des Teils (M1, M5, M6);
    fake_drcf übergeht fehlendes `movej(home)` (M3); erfundene `d_mm`/`pair` bestehen (M2).
  - Zwischen Samples wird nicht geprüft (theoretisch bis 2,6 mm Abfall je Schritt; in S1 gemessen ≤ 0,001 mm).
  - Reserve Schicht 0 = h + 1,85 mm (Düsenmesh endet 1,85 mm vor dem TCP): bei h < 8,15 mm ist jedes Teil unmachbar.
  Vorschlag: Prüfer nach Nutzerfreigabe härten und M1–M7 als Selbsttests aufnehmen. Systemseitig prüft A4.2 diese
  Punkte zusätzlich selbst.

- **Mini-Lauf `verify/oracle/minirun.py` an die alte Basislage gebunden (Cloud-verify 19.10.):** Seit der Drehung der
  Basis (1acdd9d) erzeugt der Mini-Lauf (Seed J1 = −90°, Teil bei (0, −100) in S) 1183 von 1598 Samples `collision`
  (link_3/link_2 ↔ Tisch, d_min −0,001 mm), meldet im Summary aber weiter `machbar` mit n_collision 0. Kein Gate nutzt
  ihn, nur die Selbstprüfungs-Tests (`core/tests/test_selfcheck.py`), die keine Kollision prüfen. Vorschlag: Seed
  J1 = 90° (Arm zur Arbeitsfläche), Nutzerentscheidung, verify/ gesperrt. G2 nutzt denselben Seed nur für Zufallsposen
  und bleibt aussagekräftig (Abstandsvergleich, grün).
  **Nachtrag 20.10. (Cloud-verify Strang):** Seit dem Strang hängen fünf Selbsttests in
  `verify/oracle/selftest_check_run.py` am Mini-Lauf und sind mit echtem Pinocchio/Coal rot: `test_minirun_passes`,
  `test_strand_minirun_passes`, `test_duplicate_checked_once`, `test_hardlinked_duplicate_and_parallel` (je 1183 bzw.
  1087 Kollisionen link_3 ↔ Tisch, Orakel d_min_lb 0,03 mm) und `test_collision_detected_mode` (Grundlauf kollidiert
  schon, die erwartete Fehlermeldung „bestaetigt“ fehlt). Gegenprobe ohne Änderung an `verify/` (Seed per
  pytest-Plugin im Scratchpad gesetzt): Mit `SEED` J1 = +90° statt −90° besteht der Mini-Lauf (alt und Strang, 2
  Verbinder) mit d_min_lb 10,19 mm und 0 Kollisionen, und `pytest verify` ist vollständig grün (95 passed). Vorschlag:
  in `verify/oracle/minirun.py` `SEED = np.deg2rad([90.0, 0.0, 90.0, 0.0, 90.0, 0.0])`. Nicht umgesetzt: Die Ursache
  ist der Testaufbau von vor dem Strang (Nutzerentscheidung oben), und der Hook sperrt Schreibzugriffe auf `verify/`.
  Kein Gate nutzt den Mini-Lauf; G1–G8 sind grün.
- **check_run auf S2 nicht ausführbar (Speicher):** `verify/check_run.py` lädt alle Teile gleichzeitig. Gemessen
  3,6 GB Spitze für 20 der 172 S2-Module, hochgerechnet ~30 GB; auf der 16-GB-VM beendet der OOM-Killer den
  Prüfer nach 1086 s (Exit −9, dmesg: anon-rss 13,9 GB). Systemseitig verkleinert A4.6 die Trajektorien; eine
  Prüfung Teil für Teil im Prüfer wäre die eigentliche Lösung (Nutzerentscheidung, verify/ gesperrt).

## Annahmen, die der Nutzer bestätigen muss

Siehe SPEC §10 (mit „A“ markiert) und §13.

## Protokoll

### 2026-10-18 Vorbereitung
- Branch `v2-nachtlauf` angelegt. v1 nach `legacy/` verschoben, Assets bleiben.
- SPEC, NACHTLAUF, Szenarien S1–S3, Gate-Runner `verify/run.py`, Hooks, Cloud-Setup.
- Offen: alles ab P0.

### 2026-10-18 22:43 Start (orchestrator)
- Umgebung: Python 3.12.3 (/opt/fgc-venv), ifcopenshell/trimesh/fcl/pinocchio/coal/manifold3d ok,
  tesseract_robotics ok (optional), Node v22.22.0, Playwright 1.56.1, 4 vCPU.
- Session startete auf dem Default-Branch; der Guard-Hook greift trotzdem. Die Regeln
  (Push nur auf v2-nachtlauf und v2/*, kein Force-Push, kein Merge, Sperre spec/ + verify/ nach P0)
  hält der Orchestrator zusätzlich selbst ein und gibt sie an jeden Agenten weiter.
- Ausgangslage `verify.py` (voll): G1–G8 rot (alle Schritte "fehlt"), wie erwartet.
- Ohne ultracode-Freigabe: Agent-Tool mit Hintergrund-Subagenten in Worktrees, max. 6 parallel.

### 2026-10-18 22:51 P0/A0.1 Gerüst
- Ergebnis: G8 grün (ruff, pytest core 17 passed, web lint/typecheck/test; e2e-Platzhalter grün)
- Commit: 28b3b79
- Vorab (Orchestrator): `spec/ARTEFAKTE.md` legt die in SPEC §6 offenen Feldnamen, die Schicht-/k-Semantik
  von `layer[i]`, die Prüfschnittstellen für G1/G2 und die Zweig-Bits (Annahme A nach `sol_space`) fest.
- Offen: `export_schemas` kommt mit A0.3.

### 2026-10-18 22:53 P0/A0.3 Verträge
- Ergebnis: Schema-Export + TS-Generierung laufen, Aktualitätstest grün; pytest core 46 passed, G8 grün
- Commit: 008a51b (Merge a1f13b1)
- Merge: `contracts/__init__.py` von A0.3 übernommen, `web/scripts/gen-contracts.mjs` auf A0.3-Aufruf
  (`compile`, Banner, sortiert) angeglichen; Regenerierung ergibt keinen Diff. Zwei ruff-Funde behoben.
- Annahmen (A0.3): Modelle verbieten unbekannte Felder und NaN; Szenario-`schema_version` "1"; Fixture
  `web/fixtures/run_demo` (420 Samples, 2 collision, 2 unreachable) ist nicht physikalisch geprüft.
- Vorgezogen (unabhängig von verify/): A1.1 robot, A1.2 ifc/frames/geometry, A1.6 Tesseract-Spike laufen.

### 2026-10-18 22:56 P1/A1.3 Slicer (vorgezogen)
- Ergebnis: Unit-Tests grün (Abdeckung ≥ 95 % je Schicht mit G3-Metrik, Quader + Wand mit Öffnungen)
- Commit: 339faed
- Annahmen: Naht an der Ecke nächst (x_min, y_min), jede Schicht gleich; außen CCW, Löcher CW;
  bei psi = 0 zeigt X_T entlang X_W (Quaternion (0,1,0,0)). `slice_part` liefert `SlicedPart`, `to_toolpath` den Vertrag.
- Offen: An-/Abfahrt nur in `SlicedRing` (Schema hat nur Wegpunkte), Umstellung auf `geometry.slice_section` optional.

### 2026-10-18 22:57 P1/A1.2 ifc, frames, geometry (vorgezogen)
- Ergebnis: Unit-Tests grün (83 passed gesamt); Rasterschnitt erhält Volumen auf 0,1 %
- Commit: b0c9fbe
- Befund Beispiel-IFC: 4 Wände, **keine Öffnungen**. "plumbing wall" 24 mm, ungeeignet ("24.0 mm < 60.0 mm");
  drei Wände 200 mm, geeignet. "house left" hat ein Volumen unter dem Quader (schräge/gestufte Oberkante).
- Annahmen: X_L entlang der langen Seite des kleinsten Grundriss-Rechtecks, Vorzeichen nach IFC-Platzierung;
  Ursprung min-Ecke auch in z; Booleans mit simplify(1e-3 mm) bereinigt.

### 2026-10-18 22:57 P1/A1.6 Tesseract-Spike (Bericht, kein Merge in core)
- Ergebnis: Ringaufgabe S1-Schicht 20 (73 Wegpunkte, 24 psi-Samples, 10 mm Abstand) gelöst in 4,3 s (2 Threads),
  unabhängiger Nachcheck 0 Samples unter 10 mm, kein Zweigwechsel. Kantenkollision 137 s.
- OPW-Parameter passen exakt zur URDF (a1 = 0, b = 34,5, c1..c4 = 152,5/620/559/121 mm, Offsets 0).
- Fehlend: Abstandskosten, psi-Strafe, Kantenschranke dq_max, d_min/Zeugen je Pose; Binding 0.35 jung.
- **Empfehlung: nicht hinter der Backend-Naht übernehmen.** Bericht `docs/spikes/tesseract-spike.md`.
- Commit: 66c467c

### 2026-10-18 23:01 P3/A3.1 API + Web-Client (vorgezogen)
- Ergebnis: alle Endpunkte SPEC §8 + `GET /api/runs`; pytest core 107 passed, Web lint/typecheck/test grün
- Commit: 51f5b36
- Merge-Korrektur: Die tolerante Eignungsprüfung (`eligibility(wall, None)`, bei Fehler "geeignet") durch die
  echte Signatur mit w = 30 mm ersetzt; Rauchtest mit dem Beispiel-IFC: plumbing wall ungeeignet mit Grund.
- Annahmen: run_id = relativer Pfad unter `--runs` (z. B. `verify/S1`); Jobs in Hintergrundprozessen mit
  Statusdatei; Progress-Callback `progress(stage, fraction, message)`; Upload ohne python-multipart.

### 2026-10-18 23:04 P3/A3.2 App-Shell + Stepper (vorgezogen)
- Ergebnis: vier Schritte mit Veraltet-Logik; Web lint/typecheck/vitest (22) grün, Shell-E2E mit Fake-Daten grün
- Commit: 324be60
- Merge: `web/src/api/realApi.ts` (Adapter ApiPort auf client.ts) und `registerRealApi` in `main.tsx`.
  Fake-Betrieb über `?fake=1` bzw. `?fake=ok`.
- Offen: Modulraster in der Wandansicht fehlt; 3D-Auswahl der Wand kommt mit A3.3.

### 2026-10-18 23:07 P3/A3.3 3D-Szene (vorgezogen)
- Ergebnis: Roboter (urdf-loader), Tisch, Teil mit Schnittebene bei k·h, Werkzeug, Kontaktlinie; Home-TCP aus dem
  Szenengraphen = Pinocchio-FK auf < 0,01 mm. Web vitest 31, e2e 4 passed.
- Commit: ab576b1
- Merge: SceneView von A3.3 übernommen, in App.tsx vorerst ohne Lauf eingebunden; Verdrahtung macht A3.4.
- Befund: Fixture `run_demo` ist nicht FK-konsistent (tcp passt nicht zu q). Uhr-Invariante nur mit echten Läufen prüfbar.

### 2026-10-18 23:20 P1/A1.1 robot (vorgezogen)
- Ergebnis: eigener G1-Ersatztest gegen Pinocchio grün (FK ~1e-13 mm; 2000 IK-Roundtrips; 100 000 Posen:
  erzeugendes q immer enthalten, max. 2,6e-10 rad; Ø 7,99 Lösungen). Home gültig (Zweig 2). Offizielles G1 folgt mit A0.2.
- Commit: c75af37
- Befund: URDF nutzt rpy = 1.571 statt pi/2 (bis ~0,4 mm am Flansch). IK analytisch auf idealisierter Kette plus
  Newton-Korrektur auf die exakte Kette.
- Annahme A (Zweig-Bits, geometrisch): Righty = Handgelenkzentrum hinter der J1-Achse; Above = Ellbogen über
  Schulter→Handgelenk; Flip = q5 < 0. Übereinstimmung mit Doosan-`ikin` unbelegt (Nutzer prüfen).
- Performance: `ik_batch` ~90 µs je Pose (8 Zweige), Einzel-`ik` ~2 ms → Planer nutzt `ik_batch`.

### 2026-10-18 23:23 P3/A3.4 Player + G6-Suite (vorgezogen)
- Ergebnis: eine Uhr (`sampleAt`), Timeline, Kollisionsliste, Debug-Schnittstelle, Direkteinstieg `/?run=&part=`;
  vitest 47 grün; G6-Suite schlägt erwartungsgemäß fehl, solange `runs/verify/S1`/`S3` fehlen; mit FK-konsistenten
  Dev-Läufen waren alle 8 e2e-Tests grün.
- Commit: 9b16a28
- Annahme (Nutzer prüfen): Im G6-Glückspfad beantwortet der Test nur die beiden Job-Endpunkte per `page.route`
  und verweist auf den Lauf S1 (alles andere echte API). Ein echter Job läuft mit `G6_REAL_JOB=1`.
- Annahme: Uhr-Invariante (1 mm) nimmt `unreachable`-Samples aus (q dort nur Anzeige); Status an allen 50 t geprüft.

### 2026-10-18 23:31 P1/A1.5 DRL-Emitter (vorgezogen)
- Ergebnis: v2 und v3 bestehen einen eigenen strengen G5-Prüfer (`core/tests/drl_checker.py`, Pinocchio-FK,
  eigene ZYZ, ohne roboprint) auf einem FK-konsistenten Mini-Plan; manipulierte Programme werden abgelehnt.
  Offizielles G5 (`verify/fake_drcf`) steht noch aus (A0.2). pytest 141 passed.
- Commit: 29f69c9
- Annahmen A: Orientierungsgeschw./Beschleunigungen (Druck 60 °/s, 500 mm/s², 120 °/s²; Travel 90 °/s,
  1000 mm/s², 180 °/s²), set_accj = 4 × 30-%-Gelenkgeschw.; v3 druckt standardmäßig wie v2 mit movel.
- Offen (Gerät): ob `try/finally` in DRL 2.x läuft und ein Stopp am Teach Pendant es auslöst.

### 2026-10-18 23:53 P0/A0.2 Orakel → P0 abgeschlossen, spec/LOCKED
- Ergebnis: Orakel-Selbsttests 40 passed (~18 s), ruff grün. **G1 grün** gegen das echte `roboprint.robot`.
- Vorabprobe G5: `verify.fake_drcf` akzeptiert die vom Emitter (A1.5) erzeugten v2/v3-Programme des
  handgebauten Mini-Plans (0 Fehler).
- Unabhängigkeit: `grep roboprint verify/` zeigt Imports nur in `test_g1_*`/`test_g2_*` (sonst Kommentare).
- Commit: c96b675; LOCKED auf 69f416d
- Annahmen A0.2 (verify/README.md): fake_drcf lehnt moveb/movejx/ori_type ab, Kartesisch ≤ 1000 mm/s (Datenblatt),
  Programm endet auf dem letzten Trajektorien-Sample; Zweig-Bits als 1:1-Zuordnung zu eigenen Konfigurationsklassen
  mit Singularitätsabstand. G2-Szene: Quader bei S = (0, −50), Gier 0, k = 20, Seed 20261018.

### 2026-10-19 00:26 P1/A1.4 Kollisionswelt → P1 abgeschlossen
- Ergebnis: **G2 grün** (500 Posen; konservativ, Abweichung bei freien Posen ≤ 4,3 mm, Ø 2,1 mm). G8 grün,
  pytest core 153 passed. 1,8 ms je Pose (1,7 ms mit upper = 50 mm).
- Commit: c9938a6
- Home-Pose frei über dem Tisch, d_min 30,7 mm (base_link ↔ link_2).
- **Abweichung von SPEC §5.1 (Nutzer prüfen):** keine VHACD-Zerlegung. VHACD lieferte auf diesen Meshes hohle
  Schalen (link_1: 1,1e6 statt 4,6e6 mm³), tiefe Durchdringungen blieben unentdeckt. Stattdessen eigene
  Hüllen-Bisektion mit 5 mm Toleranz und Aufblasen, sodass jeder Roh-Oberflächenpunkt abgedeckt ist (konservativ).
  Tisch: je Komponente eine konvexe Hülle (Toleranz 25 mm, ignoriert die Nuten der Profile).
- Kaltstart des Geometrie-Caches (~/.cache/roboprint/collision) ~3,5 min; zählt bei leerem Cache gegen G7.
- Offen (P4): Frame-Übergänge in `collision.py` liest das Modul direkt aus den JSONs – in `frames.py` zusammenführen;
  `robot.py` kann auf `urdf_chain.py` umstellen.

### 2026-10-19 00:34 P4/A4.0 Konsolidierung (vorgezogen)
- Ergebnis: G1, G2, G8 grün; Kollisionswelt nutzt frames/assets statt eigener JSON-Lesung; URDF wird nur noch in
  `urdf_chain.py` geparst. `ik_batch` unverändert schnell (20k Posen ~1,9 s).
- Commit: 929fe77

### 2026-10-19 00:59 P2/A2.1 Planer, Travel, Verdichtung, timing, pipeline, CLI
- Ergebnis: **G3 grün** (S1 machbar, d_min 10,83 mm nozzle_tip ↔ table in Schicht 0, 62 112 Samples, 0 collision,
  0 unreachable, 0 Zweigwechsel); **G5 grün für S1** (v2 + v3). `verify --fast`: G1, G2, G3, G5, G8 grün.
  Laufzeit S1 run-scenario 89,8 s (Grenze 180 s), check_run 26,7 s. S3: nicht machbar, 68 594 collision-Samples,
  d_min −207 mm, check_run bestätigt.
- Commit: 358e40d
- Verfahren: Planung mit schnellem Kugel-Double, danach jedes Sample gegen `collision.World` (3 Prozesse);
  bei Verstoß automatische Neuplanung mit der echten Welt. Platzierung S1: (−500, 325) mm, Gier 0°.
- Annahmen: nach dem letzten Ring nur `lift`, kein Rücktransfer nach Home; ein zusätzliches Druck-Sample am
  Ringstart trägt t_tot; Teil-ID bei Box `box_01`. Reserve zum Tisch in Schicht 0 knapp (10,83 mm bei d_hard 10 mm),
  weil die Düsenspitze nur 1,85 mm über dem TCP endet.
- Naht für P2/A2.2: `roboprint.decompose.scenario_parts(scenario, params) -> (walls, parts)`.

### 2026-10-19 01:09 P3 G6-Lauf gegen echte Läufe S1/S3
- Ergebnis: S3 erzeugt, check_run bestätigt (BESTANDEN). e2e: 7 passed, 1 failed – G6-Uhr-Invariante läuft in den
  Test-Timeout (120 s) bei `seek` auf den 62k-Sample-Läufen. Glückspfad und Kollisionspfad S3 grün.
- Offen: A3.5 (opus) behebt die Laufzeit von `seek`, ohne das Kriterium zu lockern.

### 2026-10-19 01:21 P2/A2.4 Gegenprüfung
- Ergebnis: kein falscher Systemstatus gefunden; S1 auch zwischen den Samples frei (1464 kritische Schritte,
  min 11,85 mm). Prüferlücken und SPEC-Lücken unter „Gate-Einwände“ eingetragen.
- Commit: 6c27a7a
- Folgeaufgabe A4.2: systemseitige Selbstprüfungen (Schichtreihenfolge, Travel über Druckstand, Teil auf Tisch,
  Druck im Teil) und `timing` aus derselben Geschwindigkeitsquelle wie `drl`.

### 2026-10-19 01:40 P4/A4.2 Selbstprüfungen + eine Geschwindigkeitsquelle
- Ergebnis: `verify --fast` G1, G2, G3, G5, G8 grün. S1 run-scenario 121 s unter Last (andere Agenten), Selbstprüfung 1,8 s.
- Commit: 85e8cf8
- `selfcheck.py`: Schichtreihenfolge, Travel über dem Druckstand, Teil auf dem Tisch und frei von der Roboterbasis,
  Druck im Material (1 mm), Start in Home (0,5°), Teilmaße wie Szenario/Zerlegung. Verletzung → `nicht machbar`.
- `params.py` ist die eine Quelle für Geschwindigkeiten; Zeitachse und DRL nutzen jetzt dieselben Werte
  (An-/Abfahrt v_print, Abheben/Absenken v_travel).

### 2026-10-19 01:47 P3/A3.5 G6-Uhr-Invariante → P3 abgeschlossen
- Ergebnis: **G6 grün** (`verify --gate G6`, 53 s, gegen echte Läufe S1/S3). Kriterium unverändert.
- Commit: a469800
- Ursachen: Kontaktlinie übersetzte bei jedem Sample den Shader neu; `seek` wartete auf gestaute Animationsframes.
  Neu: dauerhaftes Linienmaterial, `seek` wartet auf die Gelenkwinkel im Szenengraphen, `PacedRender`
  (höchstens ein Frame in der GPU), memoisierte Timeline/Liste, Druckbahn einmal nach Schicht sortiert.
- Screenshots unter `web/e2e/screenshots/` aus dem Gate-Lauf aktualisiert.

### 2026-10-19 02:04 P4/A4.1 UX-Prüfer
- Ergebnis: Befund `docs/ux-befund-a4-1.md` (Top 10); 7 behoben (Kontrast Kontaktzahl, gesperrter Schritt grün,
  seitlicher Überlauf, Zurücksetzen-Knöpfe, Export-Hervorhebung, Klartext-Ursache, Begriffe/Zahlenformat).
  G6 und G8 nach dem Merge grün; Screenshots neu.
- Commit: 54bb407
- Offen: Wandvorschau in 3D (API liefert keine Wandgeometrie), Modulraster/Druckzeit/Fortschritt je Modul in
  Schritt 2, Kerntexte ohne Umlaute, Export-Bericht; „Weiter“ bei 1280 × 800 unter dem Falz.

### 2026-10-19 02:18 P4/A4.4 UX-Folgeaufgaben
- Ergebnis: Wandvorschau in 3D (`GET /api/projects/{id}/walls/{wall_id}.stl`), Modulraster in Wandansicht,
  Kennzahlen Druckzeit/d_min, Fortschritt je Modul, Umlaute im Eignungsgrund, „Weiter“ bei 1280 × 800 sichtbar.
  G6 und G8 nach dem Merge grün; Screenshots aus dem Gate-Lauf.
- Commit: 48d047c
- Offen: Annahmenliste im DRL-Kopf in ASCII-Umschrift, Export-Bericht.

### 2026-10-19 02:45 P4/A4.3 Laufzeit (G7)
- Ergebnis: S1 137 s → 32,9 s (Agentenmessung), im Gate-Lauf nach Merge 50,1 s unter Last; Trajektorie bitgleich.
  `verify --fast`: G1, G2, G3, G5, G8 grün. Quader 600×200×600: 138 → 53 s.
- Commit: 4903d27
- `World.distance_batch` blockweise mit engerer Vorauswahl (~3× schneller); bei Durchdringung jetzt das echte
  Minimum (vorher bis 59 mm zu flach). Ring-Graphen und dichte Prüfung in einem fork-Pool; `--jobs 0` = vCPU.

### 2026-10-19 03:18 P2/A2.2 Zerlegung (nach Container-Neustart übernommen)
- Der Container wurde gegen 03:10 neu gestartet; der Agent A2.2 und sein S2-Lauf gingen verloren. Sein Commit
  (rebased auf den Stand mit A4.3) war vollständig und wurde gemerged. pytest core 188 passed, ruff grün.
- Commit: d5b0bc1
- Vorlauf des Agenten (vor dem Rebase, alter Planer): S2 mit 172 Modulen, alle machbar; plumbing wall ungeeignet
  mit Grund; Zerlegung 1100 s. Gate G4/G7 läuft jetzt mit dem aktuellen Stand.

### 2026-10-19 04:24 P4 G4/G5/G7-Lauf mit S2
- Ergebnis: S2 run-scenario **1271,9 s** (Grenze 1800 s), 172 Module, alle machbar, plumbing wall ungeeignet mit Grund.
  **G5 grün** inkl. S2 (fake_drcf, 1071 s). **G4 rot:** check_run vom OOM-Killer beendet (siehe Gate-Einwände).
  G7 rot nur, weil S1 in diesem Teil-Lauf nicht gemessen wurde.
- Stichprobe check_run (20 Module der Giebelwand): echte Funde – Abdeckung < 95 % in den obersten Schichten der
  Giebelmodule `house_right_front_r9_c0/_c1` (Schicht 27–29: 0 %), weil die Schalen-Offsets im schmalen
  Querschnitt verschwinden.
- Aufgaben: A4.5 (Slicer, Schmalstellen-Abdeckung), A4.6 (adaptive Verdichtung, weniger Samples → weniger Speicher).

### 2026-10-19 04:30 P4/A4.5 Slicer Schmalstellen
- Ergebnis: Prüferwerte reproduziert (76,5 / 85,9 / 0 %), Ursache: Schalenringe verschwinden im schmalen Querschnitt.
  Fix: bis zu 3 geschlossene Zusatzringe mit kleinerem Versatz, wenn die Abdeckung < 97 %. Giebelmodul r9_c0 jetzt
  ≥ 98,4 % je Schicht. Unit-Tests + G3 (S1) grün. S2-Neulauf steht aus.
- Commit: f6974a4

### 2026-10-19 04:32 P4/A4.6 adaptive Verdichtung
- Ergebnis: S1 62 112 → 52 124 Samples (−16 %); bindend ist max|Δq| ≤ 0,005 rad (Untergrenze ~44 400 Druck-Samples),
  nicht der 5-mm-Schritt. G3 grün, Prüfer-Untergrenze d 10,014 mm. Speicherspitze check_run S1 642 → 623 MB:
  der Speicherbedarf je Teil im Prüfer hängt kaum an der Samplezahl. Das S2-OOM ist systemseitig nicht lösbar.
- Commit: 59b01d0

### 2026-10-19 05:29 P4 voller verify-Lauf
- Ergebnis: G1, G2, G3, G5, G6, G7, G8 **grün**; G4 **rot**, weil check_run auf S2 erneut vom OOM-Killer beendet
  wurde (1048 s, Exit −9). S2 run-scenario 1132,8 s, S1 33,6 s. G5 prüfte alle 172 S2-Programme + S1 (954,6 s).
- Commit: adec38b
- Nachweis-Lauf: check_run je Wand bzw. in Blöcken zu 20 Modulen und S3 separat (läuft).

### 2026-10-19 07:00 P5 Abschluss
- S2-Nachweis in Teilmengen (unveränderter Prüfer): 172/172 Module ohne Fehler je Modul; Giebelwand komplett
  bestanden; Blockvolumina summieren sich zum Wandvolumen. S3 separat BESTANDEN (61 010 bestätigte Kollisionen).
- README v2 und MORGENBERICHT.md committet, Draft-PR v2-nachtlauf → main geöffnet (nicht gemerged).
- Endstand Gate-Runner: G1, G2, G3, G5, G6, G7, G8 grün; G4 rot (Prüfer-Speicher, siehe Gate-Einwände).

### 2026-10-19 08:25 Nacharbeit nach Nutzerentscheidung
- **Nutzerfreigabe (Tobias, Chat):** `verify/` darf geändert werden, damit der Prüfer Teil für Teil prüft und
  allgemein ressourcenschonend wird. Das Paar base_link ↔ link_2 (~33 mm) ist akzeptabel: Es zählt künftig für
  collision und d_hard, aber nicht mehr für die d_target-Schwelle (warn). G2-Lockerung bei Durchdringung erklärt.
- Aufgaben: A6.1 Prüfer Teil für Teil + Cache (verify/, SPEC-Nachtrag), A6.2 Statusregel base_link ↔ link_2 (core),
  A6.3 Laufzeit Zerlegen/Export (core).

### 2026-10-19 09:11 P6/A6.3 Zerlegen und Export schneller
- Ergebnis: S2 run-scenario **1131 s → 266 s** (decompose 486 → 246 s, export 645 → 19,5 s), Ergebnisse unverändert
  (172/172 machbar, gleiche Teile und d_min). S1 55 → 38 s. G3 grün, pytest 195 passed, fake_drcf auf S1 + neuem S2 bestanden.
- Commit: 32570b0
- Ursache: Der bestbewertete Platzierungskandidat des Hauptmoduls war nicht machbar und löste eine teure
  Nachplanung (~385 s) aus, bevor der zweite Kandidat geprüft wurde. Jetzt erst alle Kandidaten mit dem schnellen
  Double, Nachplanung nur, wenn keiner machbar ist. Export: Teile mit gleichem Plan (gleiche Geometrie und
  Platzierung) einmal aufbereiten, Kopien nur mit neuer part_id. Neues Feld `summary.parts[].same_as`.

### 2026-10-19 10:00 P6 voller verify-Lauf nach A6.1–A6.3
- Ergebnis: **G1–G8 alle grün.** S1 33,7 s, S2 195,0 s, check_run S2 555,8 s (Teil für Teil, Inhalts-Cache),
  S3 run 81,8 s + check 175,9 s, fake_drcf 33,6 s, e2e 54,9 s.
- Commit: aad5ffd
- Offen (A6.4, in Arbeit): Gliedpaare i ↔ i+2 nur gegen collision/d_hard; Warnschwelle 20 mm gegen den Druckstand
  (beide Nutzerentscheidungen 19.10.2026).

### 2026-10-19 11:35 P6 Abschluss: voller verify-Lauf
- Ergebnis: **G1–G8 grün.** S1 36,2 s (90,2 % ok, 9,8 % warn, d_min 10,83 mm), S2 225,8 s, check_run S2 55,4 s
  (4 von 172 Modulen geprüft, Rest byteidentische Kopien), S3 bestätigt, fake_drcf 28,7 s, e2e 42,2 s.
- Commit: 83be8ac
- A6.4: Gliedpaare i ↔ i+2 nur gegen collision/d_hard, d_target_printed 20 mm (Nutzerentscheidungen 19.10.2026).
  Im Prüfer sind am Druckstand zwischen 20 und 50 mm `ok` und `warn` zulässig; collision und d_hard bleiben streng.
- A6.5: Kopien schreiben part.stl/part.json byteidentisch zum Repräsentanten (Geometrie-Toleranz 0,01 mm).
- A6.6: Leistungseinbruch durch A6.4 behoben (S1 426 s → 36 s, Ergebnis identisch).

### 2026-10-19 12:55 Lokaler Start unter Windows
- Ergebnis: v2 läuft lokal unter Windows 11 mit Python 3.14 (`.venv`, `pip install -e "core[dev]"`, `npm --prefix web ci`).
  S1 machbar, d_min 10,83 mm, 0 collision, 0 unreachable, 208 s (Cloud 36 s). S3 nicht machbar, 61 011 collision, 49 s.
  API-Job Giebelwand (house right front) per curl ohne Parameter: 30/30 Module machbar, 264 s. Viewer rendert Lauf S1.
  (Korrektur 13:20: nicht über den Viewer gestartet; der Viewer schickt alle Parameter, siehe nächster Eintrag.)
- Neu: `scripts/dev.ps1` (Gegenstück zu `dev.sh`), Windows-Hinweise in der README.
- Ursache der Laufzeit: Windows kennt kein `fork`, alle Pools fallen auf einen Prozess zurück (`can_fork_pool`).
- Offen: Die Beispiele „Referenzmodul“ und „Kollisionsbeispiel“ im Schritt Modell schlagen fehl
  (`POST /api/projects` → 422 „Szenario hat keine IFC-Quelle“), weil S1/S3 eine Box als Quelle haben. G6 deckt das
  nicht ab, die e2e-Tests öffnen Läufe direkt über `?run=`.

### 2026-10-19 13:20 Viewer-Jobs repariert (Nutzertest Tobias)
- **Jeder Job aus dem Viewer scheiterte** mit „Unbekannter Parameter im Szenario: pump_voltage_v“. Der Viewer schickt
  alle Parameter aus `web/src/state/params.ts` mit, zwei Schlüssel wichen von `PlannerParams` ab
  (`pump_voltage_v` → `v_pump_v`, `ds_mm` → `step_mm`). Die API prüft Parameter jetzt beim Anlegen (422 mit Klartext)
  statt erst im Jobprozess. Test `test_web_default_params_accepted` liest `params.ts` und schickt die Standardwerte.
- **Quader-Beispiele S1/S3 im Schritt Modell**: Projekt mit einer Wand `box`, Wandmesh als Quader im Frame L. Der Job
  übernimmt das Beispielszenario (Quelle, Planermodus, `placement_override`), nur `params` kommen vom Viewer.
  Geprüft im Browser (Edge, headless): Kollisionsbeispiel → 61 011 collision, nicht machbar, Kollisionsliste.
- **Windows: `status.json`-Sperrkonflikt.** `os.replace` scheitert mit PermissionError, solange die API die Datei liest.
  Folge: erfolgreiche Jobs als failed gemeldet, Abbruch mitten im Lauf über den Fortschritts-Callback, verlorene
  Fehlermeldungen („Jobprozess beendet (Exit-Code 1)“). Jetzt kurze Wiederholung bei PermissionError und eine
  Temp-Datei je Prozess/Thread. Test `test_status_file_concurrent_read_write` (2000 Schreibvorgänge gegen Leser).
- Bekannt, nicht behoben: `test_traversal_symlink` scheitert unter Windows ohne Symlink-Recht (WinError 1314),
  unabhängig von diesen Änderungen.
- Zum Beispiel-IFC: Es enthält nur 4 IfcWall (links, rechts vorne, rechts hinten, Installationswand); die Giebelseiten
  vorne und hinten sind nicht modelliert. Die Wandvorschau legt die Wände als Raster nebeneinander (`layoutWalls`),
  nicht in Gebäudelage.

### 2026-10-19 14:30 Roboter gedreht, Transfer-Mindesthöhe, Hausansicht (Nutzertest Tobias)
- **Roboterbasis stand 180° verdreht.** Das Kabel tritt bei −Y_B aus `base_link` aus (URDF-Mesh, bis −349 mm) und
  lag mit `quat` (1, 0, 0, 0) auf dem Tisch (Kabelende y_W = 741 mm). Real hängt es über die nahe hintere Kante
  (y_W = 1230). Jetzt `quat` (0, 0, 0, 1): S liegt bei +485 mm in Y_B statt −485 mm. Folge vorher: Tisch und Teile im
  Basis-Frame gespiegelt, also DRL-Ziele hinter dem Roboter; die Sperrzone der Platzierung (konvexe Hülle von
  `base_link` samt Kabel) ragte 349 mm über die Arbeitsfläche. Test `test_cable_hangs_off_the_table`.
  **Alle Läufe und Gates vor diesem Eintrag gelten für die falsche Ausrichtung; voller verify-Lauf steht aus**
  (lokal fehlen Pinocchio und Coal, also in der Cloud).
- **Transfer sackte unter die Mindesthöhe.** Die movej zwischen zwei Ringen sank über dem Teil knapp unter
  z_lift − TOL_LIFT_MM (25 mm); der Planer hielt sie für frei, die Selbstprüfung (b) verwarf das Teil danach.
  Jetzt gilt so ein Transfer als unfrei und bekommt den Zwischenpunkt (SPEC §5.3). Test `test_transfer_sackt_unter_mindesthoehe`.
- **Höhenexperiment** (Quader 600 × 200, gedrehte Basis, mit Transfer-Fix, Windows seriell): 400 mm (S1) machbar
  θ = 90°; 500/600 mm machbar θ = 0° seitlich; 800 mm machbar θ = 90° (Suche) und θ = 0° direkt vor dem Roboter
  (lange Seite zum Roboter, d_min 10,00 mm). Laufzeit 4–7 min je Quader. Die Zerlegung begrenzt H* weiterhin auf
  `h_upper_mm` = 400 (`decompose_plan.DECOMPOSE_DEFAULTS`, Laufzeitannahme aus dem Nachtlauf); Anheben ist eine
  Nutzerentscheidung (Laufzeit G7, Prozess).
- **Hausansicht** im Schritt Modell: Umschalter „Wände nebeneinander | Haus“. API: `ProjectInfo.building_mm`,
  `GET .../walls/{id}.stl?frame=building` (Wand in Gebäudelage, Ursprung = min-Ecke der Wände in G),
  `GET .../context.stl` (Decken, Dach, Stützen usw. aus `ifc.read_context`). Quader-Projekte haben keine Hausansicht.

### 2026-10-19 16:00 Modulhöhe höchstens als Parameter (Nutzerentscheidung Tobias)
- **Neuer Parameter `module_height_max_mm`** (Standard 400 mm, Lehm unter Eigengewicht) in `PlannerParams` und im
  Viewer („Modulhöhe höchstens“). Er ist die obere Schranke der H*-Bisektion (`scenario_parts` → `h_upper_mm`).
- **H* wird mit voller Planung bestätigt** (`DecomposeParams.h_verify`, an in `DECOMPOSE_DEFAULTS`): Die Vorprüfung
  (Kugel-Double) hält Quader bis ~1000 mm für machbar. Danach bisektiert die volle Planung in 50-mm-Schritten
  zwischen h_min und dem Vorprüfungs-H*. Ergebnisse werden gecacht, Monotonie in Breite und Höhe genutzt. Test
  `test_hstar_volle_planung_bestaetigt_die_vorpruefung`. Viewer zeigt „höchstes Modul (Grenze X mm)“.
- **Giebelwand `1AQAupaRP1txwK1AGiN61V`, Windows seriell:** Grenze 400 mm → 30 Teile, alle machbar, höchstens 370 mm
  (10 Reihen à 370, letzte 296), 449 s. Grenze 1000 mm nach 1 h 45 min abgebrochen, ohne Ergebnis.
- **Offen: Laufzeit bei hoher Grenze.** Jeder Bestätigungsschritt über der Kollisionsgrenze ist eine volle Planung,
  die erst nach allen Platzierungen scheitert. Unter Windows seriell ist das für die App zu langsam. Messung mit
  4 vCPU und fork im Cloud-Lauf.

### 2026-10-19 16:21 Voller verify-Lauf nach gedrehter Roboterbasis (1acdd9d) und Testfix
- Ergebnis: **G1–G8 grün.** S1 59,0 s (40 718 Samples, 90,5 % ok, 0 collision/unreachable, d_min 10,83 mm),
  S2 259,9 s (172/172 machbar), check_run S2 47,1 s, S3 bestätigt, fake_drcf 24,0 s, e2e 45,9 s.
- Testfix b02740f: DRL- und Selbstprüfungstest lasen fest kodierte Werte aus der alten Basisorientierung.
- Commit: b02740f

### 2026-10-19 16:35 Cloud-verify nach Nutzertest
- Anlass: Basis um 180° gedreht (1acdd9d), Transfer-Mindesthöhe (55124ee), `module_height_max_mm` und `h_verify`
  (7e42743), API/Viewer (39340a5, 5019db7). Lauf auf der Cloud-VM (4 vCPU), Python `/opt/fgc-venv`.
- Parallel lief eine zweite Session (anderer Container, Eintrag 16:21, Testfix b02740f) mit demselben Befund; ihre
  Teständerungen und Screenshots sind übernommen, sie entsprechen meinen.
- Vorab `pytest core -n 2`: **2 rot**, beide Testannahmen der alten Basislage, kein Produktfehler:
  - `test_drl.py::test_checker_rejects_bad_programs` suchte den ZYZ-Text `180, 180, 0`; mit gedrehter Basis lautet
    die Düsenorientierung in B `0, 180, 0`. Die Mutation versetzt jetzt den ersten ZYZ-Winkel der ersten passenden
    `posx` um 180° (Basislage-unabhängig); der Prüfer schlägt weiter an.
  - `test_selfcheck.py::test_e_kein_home_start` setzte nach dem Abschneiden n_collision = 0 fest; der Mini-Lauf aus
    `verify/` hat seit der Drehung Kollisionssamples (siehe Gate-Einwände), also widersprach das Summary den Arrays.
    Der Test zählt die Status jetzt aus den Arrays; geprüft wird weiter Check (e).
- Danach `ruff` grün, web lint/typecheck/test grün (57 Tests).
- **Voller verify-Lauf: G1–G8 grün** (907 s gesamt, Bericht `runs/verify/report.json`):

| Gate | Ergebnis | Laufzeit | Kernzahlen |
|---|---|---|---|
| G1 | grün | 8,9 s | FK/IK gegen Pinocchio |
| G2 | grün | 43,5 s | 500 Posen gegen Coal |
| G3 | grün | 76,9 s, check 22,9 s | S1 machbar, d_min 10,83 mm, 90,5 % ok / 9,5 % warn, 0 coll/unreach, 40 718 Samples |
| G4 | grün | S2 330,5 s, check 57,6 s; S3 42,0 s, check 63,0 s | S2 172 Teile, alle machbar (168 Kopien), höchstes Modul 380 mm, d_min 10,83 mm; S3 nicht machbar, Prüfer bestätigt |
| G5 | grün | 36,5 s | fake_drcf S1 und S2, 0 Fehler |
| G6 | grün | 57,0 s | e2e 8 passed; Screenshots unter `web/e2e/screenshots/` aktualisiert |
| G7 | grün | — | S1 76,9 s (≤ 180), S2 330,5 s (≤ 1800) |
| G8 | grün | 168 s | ruff, pytest core (151,7 s), web lint/typecheck/test |

- Gegenüber 2a43c6b (falsche Ausrichtung) S1 36 → 77 s, S2 226 → 331 s (Lauf 16:21: 59 s / 260 s, Streuung der VMs):
  andere Platzierungen und volle H*-Bestätigung (`h_verify`). S1 weiter d_min 10,83 mm.

### 2026-10-19 17:35 Laufzeitmessung Giebelwand, Modulhöhe höchstens 1000 mm (Cloud, 4 vCPU)
- Szenario `/tmp/giebel_h1000.json`: Kopie von S2, nur Wand `1AQAupaRP1txwK1AGiN61V`, `module_height_max_mm` = 1000,
  `expect` = {}. Lauf `timeout 3600 … run-scenario … --out runs/local/giebel_h1000`, Start 14:33 UTC.
- **Ergebnis: Timeout nach 3600 s (Exit 124), kein Ergebnis**, 0 Teile, kein höchstes Modul. Der Lauf kam nicht über
  die H*-Suche der ersten Wand hinaus (`choose_grid` → `HStar._confirm`); es wurde noch kein Teil geplant.
- Wo die Zeit hängt (py-spy-Stichprobe alle 30 s, Stack des Hauptprozesses; Quader 600 × 200 × h, 3 Kandidaten):

| Zeit (UTC) | Schritt `_verified_ok` | Phase | Dauer | Ergebnis |
|---|---|---|---|---|
| 14:33–14:37 | h = 1000 | Double-Planung, Kandidat 1–3 | ~4 min | keiner machbar |
| 14:37–14:48 | h = 1000 | Nachplanung (`replan_at`), Kandidat 1–3 | ~11 min | nicht machbar |
| 14:48–14:49 | h = 550 | Double-Planung, Kandidat 1–2 | ~1,5 min | machbar (Kandidat 2) |
| 14:49–14:59 | h = 750 | Double-Planung, Kandidat 1–3 | ~10 min | keiner machbar |
| 14:59–15:33 | h = 750 | Nachplanung Kandidat 1 | > 33 min | beim Timeout offen |

- Befund: Die Bestätigung bisektiert 1000 → 550 → 750 → …; jeder Schritt über der Grenze kostet bis zu 3 Double-Planungen
  **plus** 3 Nachplanungen mit der echten Welt. Die Nachplanung ist der Engpass: bei h = 1000 scheitert sie früh
  (~3,5 min je Kandidat), bei h = 750 nahe an der Grenze plant sie tief und brauchte für einen einzigen Kandidaten
  über 33 min. Bis zur 50-mm-Genauigkeit folgen noch mindestens 2–3 weitere Schritte (650/700/800), danach erst die
  Zellplanung der Wand. Die Erwartung „Grenze bei ~800 mm“ ließ sich in 1 h nicht bestätigen; sicher ist nur
  550 machbar, 1000 nicht machbar, 750 offen.
- Nur gemessen, nichts getunt. Ansatzpunkte für später (Nutzerentscheidung): Nachplanung in der H*-Bestätigung
  weglassen oder auf einen Kandidaten begrenzen, Bisektion bei der Quader-Höhe aus dem Höhenexperiment (800 mm)
  beginnen, Zeitlimit je Bestätigungsschritt.

### 2026-10-19 18:40 Höhensuche statt Bisektion der vollen Planung (Nutzerentscheidung Tobias)
- **Anlass:** Mit `h_verify` lief die Giebelwand bei Grenze 1000 mm lokal 1 h 45 min und in der Cloud 1 h ohne
  Ergebnis (Eintrag 17:35). Jeder Bisektionsschritt plante von Schicht 1 neu, gescheiterte Schritte mit Nachplanung.
- **Prinzip (exakt bei fester Platzierung und gleicher Diskretisierung):** Ob Schicht k geht, hängt nur vom Druckstand
  darunter ab; ein niedrigerer Quader besteht aus den unteren Schichten des höheren. `planner.scan_height` plant den
  Quader b × T × H*_vor deshalb einmal von unten, prüft jeden Ring sofort mit der echten Welt
  (`PartPlanner(stop_at_bad=True)`, mit lokaler Ring-Nachbesserung) und stoppt an der ersten Schicht, die nicht geht
  (unerreichbar, d < d_hard, Zweigwechsel im Ring, unfreier Transfer). H* = Oberkante der Schicht darunter.
  Vollquader-Zellen bis H* bekommen den Plan als Ausschnitt (`truncate_plan`), wenn ihre Ringe exakt gleich sind;
  sonst normale Planung. Nicht global optimal: Der Planer entscheidet Schicht für Schicht, über 3 Platzierungen.
- **Tests:** `test_niedrigeres_prisma_ist_praefix_des_hoeheren` (Plan 30 mm = Ausschnitt des 60-mm-Plans, bitgleich),
  `test_hoehensuche_stoppt_an_der_ersten_schicht_die_nicht_geht`, `test_quaderzelle_bekommt_den_ausschnitt_der_hoehensuche`,
  `test_hstar_hoehensuche_bestaetigt_die_vorpruefung`. pytest core 169 grün (ohne Symlink-Test, Windows).
- **Giebelwand `1AQAupaRP1txwK1AGiN61V`, Windows seriell:**

| Grenze | vorher | jetzt | Ergebnis |
|---|---|---|---|
| 400 mm | 449 s | 194 s (Suche 57 s, schräge Oberreihe 116 s) | 30 Teile à 370 mm, alle machbar, d_min 10,83 mm |
| 1000 mm | > 1 h 45 min, abgebrochen | 801 s (Suche 568 s, schräge Oberreihe 212 s) | 12 Teile à 910 mm (oben 896), alle machbar, d_min 10,06 mm |

- H* ≥ 910 mm liegt über den erwarteten ~800 mm: Die Suche bessert jeden Ring gegen die echte Welt nach, was der reine
  Double-Plan nicht tut. Jeder Sample ist mit der echten Welt geprüft, Selbstprüfung grün; Orakel-Bestätigung im
  nächsten Cloud-verify.
- `DecomposeParams.h_verify` und `h_verify_step_mm` entfallen; `scenario_parts` übergibt die Höhensuche im Modus
  `collision_aware`.

### 2026-10-19 18:45 Druckeinstellungen nach Kategorien (Variante A, Entwurf freigegeben von Tobias)
- Branch `v2/params-akkordeon` von `origin/v2-nachtlauf` (b0fa62f), nur `web/` und dieser Eintrag. Nicht gemergt;
  der Merge folgt nach dem Nutzertest.
- **Panel „Druckeinstellungen“** wie bei Kunststoff-Slicern: Akkordeon mit acht Kategorien (Schicht & Strang, Module,
  Geschwindigkeit, Pumpe, Bewegung, Abstände, Bahnplanung, Steuerung & Export), alle zugeklappt mit Kurzfassung
  („10 mm · 30 mm · 2 Schalen“, „100 · 250 mm/s“, „DRL v2“). Modus „Grundlegend | Alle“: 9 von 21 Parametern
  grundlegend. Suche über Label und Gruppentitel (ohne Groß-/Kleinschreibung und Umlaute, jedes Wort muss passen)
  ignoriert den Modus und klappt Gruppen mit Treffern auf. Hinweis „12 weitere Parameter unter „Alle““ mit Badge der
  versteckten Änderungen; ein Klick schaltet auf „Alle“ und klappt deren Gruppen auf. „Ergibt bis zu ⌊H/h⌋ Schichten
  je Modul.“ Keine Profil-Auswahl.
- Geändert = Primärfarbe (Punkt, fettes Label, Rand und Tönung des Felds, Badge „N geändert“ je Gruppe und im Kopf),
  das Gelb entfällt. Annahme = gelbes „A“ (gefüllt, `autoContrast`) mit Tooltip und zugänglichem Text, bei `t_tot_s`
  „Annahme, vorläufig“. Reset-Knopf je Zeile nur bei Änderung, Platz reserviert. Icons als Inline-SVG
  (`ParamIcons.tsx`), Tabler ist keine Abhängigkeit.
- Logik als reine Funktionen in `web/src/state/params.ts` (`PARAMS`, `PARAM_GROUPS`, `visibleParams`, `groupViews`,
  `hiddenInfo`, `groupSummary`, `secondaryLine`, `layersPerModule`); `tcp_name` und `dialect` sind Text- bzw.
  Auswahlparameter im selben Modell. Schlüssel und Defaults unverändert.
- **Kopplung an den Kern:** `core/tests/test_api.py::test_web_default_params_accepted` liest `params.ts` mit Regex
  (Schlüssel und Default im selben Objektliteral, Zahl der Schlüssel-Literale = Zahl der Zahlenparameter,
  `tcp_name`/`dialect` als eigene Zeile). Deshalb stehen die Text- und Auswahlparameter nach Feldnamen und die
  Defaults in `STRING_DEFAULTS`; ein Vitest prüft dieselben Ausdrücke, damit eine Web-Änderung den Kerntest nicht
  still bricht.
- „Zerlegen & prüfen“ samt Grund sitzt `sticky` am unteren Rand der Seitenleiste (Hintergrund `--mantine-color-body`).
  Geprüft bei 1280 × 800 und 1024 × 800 (Seitenleiste 440/340 px), hell und dunkel: Knopf im Bild, kein
  horizontaler Überlauf. Unter `lg` sind Feld 100 px und Labels 12 px breit bzw. groß, sonst brachen Labels mitten im
  Wort. Hinweis im Export auf „Druckeinstellungen → Steuerung & Export“ angepasst.
- e2e `shell.spec.ts`: `params-toggle` entfällt; der Test klappt Pumpe und Geschwindigkeit auf und erwartet
  „vorläufig“ am Kennzeichen von `t_tot_s`. Neue Test-IDs: `param-group-<id>`, `param-mode`, `param-search`,
  `param-hidden-note`.
- Checks lokal (Windows 11, Node 24): web lint, typecheck und test grün (79 Tests, davon 22 neu in `params.test.ts`
  und `ParamsPanel.test.tsx`). e2e **8 passed** (29,8 s) gegen lokal erzeugte Läufe `runs/verify/S1` (2 min) und
  `runs/verify/S3` (57 s), Playwright-Chromium dafür nachinstalliert. `pytest core/tests/test_api.py -k
  web_default_params` grün. Screenshots `2-zerlegen.png` und `g6-2-zerlegen.png` zeigen das neue Panel.
- Cloud-Prüfung nach Merge von v2-nachtlauf (Merge f591f9f, PROGRESS-Konflikt: beide Einträge in zeitlicher Reihenfolge, sonst konfliktfrei): web lint, typecheck grün, vitest 79 passed; ruff grün; pytest core -n 2 216 passed, 2 skipped; `verify.py --fast` G1, G2, G3, G5, G8 grün (`--fast` lässt G6 aus, weil G6 `slow` ist); e2e separat gegen S1 (verify.py) und S3 (`run-scenario`, check_run bestanden): 9 passed, davon neu `params.spec.ts` (kein Überlauf bei 1280 × 800, Knopf sticky, hell und dunkel). G4 und G7 nicht geprüft.
- Gemergt in `v2-nachtlauf` auf Stand 09d7de4. Konflikte nur in `PROGRESS.md` (Einträge zeitlich geordnet) und
  `web/e2e/screenshots/g6-2-zerlegen.png` (Fassung des Branches mit dem neuen Panel).

### 2026-10-19 19:15 Cloud-verify nach Höhensuche
- Anlass: Höhensuche `planner.scan_height` statt Bisektion der vollen Planung (761c3e7, ea4f66f). Cloud-VM 4 vCPU,
  Python `/opt/fgc-venv`, Stand ea4f66f.
- Vorab: `pytest core -q -n 2` 216 passed, 2 skipped (499 s); `ruff` grün; web ci/lint/typecheck/test grün (57 Tests).
- **Voller verify-Lauf: G1–G8 grün** (1031 s gesamt, Bericht `runs/verify/report.json`), nichts zu beheben:

| Gate | Ergebnis | Laufzeit | Kernzahlen |
|---|---|---|---|
| G1 | grün | 11,8 s | FK/IK gegen Pinocchio |
| G2 | grün | 51,6 s | 500 Posen gegen Coal |
| G3 | grün | 93,2 s, check 30,2 s | S1 machbar, d_min 10,83 mm, 0 coll/unreach |
| G4 | grün | S2 302,5 s, check 88,1 s; S3 52,0 s, check 74,8 s | S2 172 Teile, alle machbar, höchstes Modul 380 mm, d_min 10,83 mm, Orakel 4 Vertreter voll geprüft (Rest inhaltsgleich), d_min_lb ≥ 10,01 mm, 0 Kollisionen; S3 nicht machbar, Prüfer bestätigt |
| G5 | grün | 42,5 s | fake_drcf S1 und S2, 0 Fehler |
| G6 | grün | 63,2 s | e2e grün; Screenshots unter `web/e2e/screenshots/` aktualisiert |
| G7 | grün | — | S1 93,2 s (≤ 180), S2 302,5 s (≤ 1800) |
| G8 | grün | 220,7 s | ruff, pytest core (203,8 s), web lint/typecheck/test |

- Vergleich zum Lauf 16:35: S1 77 → 93 s (S1 nutzt die Höhensuche nicht, Planung unverändert; Streuung der VM),
  S2 331 → 303 s. In S2 kostet die Höhensuche je Wandgruppe ~101 s (`*.scan`), die Zerlegung insgesamt 270 s.


### 2026-10-19 19:20 Giebelwand mit Modulhöhe höchstens 1000 mm, Orakel-Bestätigung (Cloud, 4 vCPU)
- Szenario `/tmp/giebel_h1000.json` wie im Eintrag 17:35 (Kopie S2, Wand `1AQAupaRP1txwK1AGiN61V`,
  `module_height_max_mm` = 1000, `expect` = {}, `limits.wall_time_s` = 10⁶), Stand ea4f66f.
- **Lauf: 1095 s, Exit 0** (vorher Timeout nach 3600 s). Zerlegung 1082 s, davon Höhensuche 912 s (Windows seriell
  568 s), Planung der schrägen Oberreihe 157 s, Export 11 s.
- **12 Teile, alle `machbar`**: 9 × 600 × 200 × 910 mm (Reihen r0–r2, Platzierung (−450, 250), 90°), 3 × 600 × 200 ×
  896 mm (Oberreihe r3 mit schräger Oberkante, (−625, 300), 90°). Höchstes Modul 910 mm (`bbox_P`). d_min (Planer)
  10,33 mm (Windows: 10,06 mm).
- **Orakel `verify.check_run`: BESTANDEN (0 Fehler, 89 s).** 2 Vertreter voll geprüft, die übrigen 10 sind
  inhaltsgleich (`same_as`, Hash):

| Vertreter | Samples | Kollisionen | d_min_lb Orakel | Abdeckung min | max. Schritt TCP / q |
|---|---|---|---|---|---|
| r0_c0 (910 mm, für r0–r2) | 105 683 | 0 | 11,85 mm | 99,52 % | 4,01 mm / 0,0049 rad |
| r3_c0 (896 mm, für r3) | 88 443 | 0 | 11,04 mm | 98,38 % | 3,96 mm / 0,0049 rad |

- Bahnabweichung und Achsabweichung 0. Das Orakel weicht nicht ab; jedes Modul ist bestätigt.
- Wandabdeckung: Mit `expect` = {} läuft das Orakel im Modus S1 und prüft die Wand nicht. Zusatzlauf auf einer Kopie
  mit den S2-Erwartungen: Für diese Wand Volumen der Teile 1 269 264 902 mm³ gegen IFC 1 269 264 935 mm³
  (Δ 3·10⁻⁸), Überlappung 0, kein Fehler zu Eignung oder Überhang. Die einzigen 3 Fehler betreffen die übrigen
  Wände des IFC, die das Szenario bewusst weglässt („fehlt in summary.walls“).
- Damit ist H* ≥ 910 mm für 600 × 200 mm unabhängig bestätigt; die Erwartung ~800 mm (Double-Plan) war zu vorsichtig.

### 2026-10-20 13:30 Druckplatz statt Platzierungssuche (Nutzerentscheidung Tobias)
- **Anlass:** „Die Wand wird neben dem Roboter an der Tischseite gedruckt. Lieber zentral vor dem Roboter.“ Die
  Giebelwand stand bei (−450, 250) und (−625, 300) mm, 90° gedreht, also seitlich am Rand und mit der kurzen Seite
  zum Roboter.
- **Ursache:** `rank_placements` maß den kleinsten Vorauswahl-Abstand an wenigen Probewegpunkten. Über
  `_CULL_MM` = 50 mm schätzt das Kugel-Double nur mit Hüllkugeln. Fast der ganze Tisch bekam deshalb denselben Score
  (Quader 600 × 200 × 910: 49,9 bis 51,1 mm), und Rauschen entschied. Sieger war (650, 325) mm, 90°. Jedes Modul
  suchte für sich, und `placement_override` galt nur für den Einzelquader.
- **Messung** (Quader 600 × 200, Grenze 1000 mm, `scan_height` an genau einer Lage, Windows):

| Lage (x, y) in S | vor J1 | Gier | H* | d_min | begrenzt durch |
|---|---|---|---|---|---|
| (0, +100) | 385 mm | 0° | 250 mm | 10,83 | link_4 im Druckstand (d = −3,6 mm) |
| (0, 0) Tischmitte | 485 mm | 0° | 940 mm | 10,00 | tool_body ↔ link_4 ab Schicht 54 |
| **(0, −50)** | 535 mm | 0° | **950 mm** | 10,83 | link_2 ↔ Druckstand, Schicht 96 |
| (0, −100) / (0, −150) | 585 / 635 mm | 0° | 940 / 920 mm | 10,83 | link_2 bzw. Reichweite |
| (0, −200) / (0, −250) | 685 / 735 mm | 0° | 880 / 850 mm | 10,83 | Reichweite |
| (−400 / −200 / +200 / +400, −50) | | 0° | 810 / 950 / ≥ 1000 / 940 mm | 10,83 | Reichweite (rechts besser, TCP-Versatz) |
| (0, 0) / (0, −200) | | 90° | 150 / 640 mm | 10,83 | tool_body ↔ link_4 / Zweigwechsel |
| (−450, 250), alte Seitenlage | | 90° | 960 mm | 10,06 | Zweigwechsel |

- **Entscheidungen (Grilling mit Tobias, alle Empfehlungen angenommen):** ein Druckplatz je Lauf für alle Module;
  der Platz ist eine Eingabe der Zerlegung (Änderung → „veraltet“); keine Platzierungssuche mehr, auch nicht für S1;
  Standard (0, −50) mm (gleiche Höhe wie die Mitte, aber ohne den knappen Kontakt am Handgelenk); Rastpunkte
  x −200…200 × y −250…0 mm im 50-mm-Raster, nie zum Roboter hin; nur Gier 0; geht ein Modul nicht, wird es
  niedriger oder kleiner, nie gedreht oder verschoben; kein Verschieben einzelner Module nach der Zerlegung (später
  denkbar: mehrere Module nebeneinander, dann sind gedruckte Module Hindernisse).
- **Kern:** `PlannerParams.spot_x_mm`/`spot_y_mm` (Standard 0/−50), geprüft in `__post_init__` gegen
  `params.spot_grid()` (API: 422 „kein Rastpunkt“). `planner/placement.py`: `spot_placement`, `placement_score` (ein
  Platz, Vorprüfung der H*-Bisektion); Rastersuche, `distinct`, `find_placement`, `rank_placements`,
  `PartPlan.candidates` und `SphereWorld.with_placement` entfallen. `plan_part` und `scan_height` planen genau einen
  Platz (ohne Angabe den Druckplatz, mit Prüfung von Tischplatte und Basis). `scenario_parts` reicht
  `placement_override` an Vorprüfung, Höhensuche und Teilplanung durch.
- **Viewer:** „Druckeinstellungen → Module“ zeigt den Druckplatz als Draufsicht (`SpotPicker`): Tisch, Roboter als
  Kreis um J1, Kreuz in der Tischmitte, Ring am Standard, Rastpunkte, Modulumriss (Wanddicke × höchstens 600 mm).
  Ziehen, Klick oder Pfeiltasten rasten ein, Home und der Reset-Knopf führen zum Standard. Der Platz zählt als eine
  Änderung. Fokus beim Ziehen ohne Scrollen (sonst sprang das Feld unter dem Zeiger weg, e2e hat es gefunden).
  Logik in `web/src/state/spot.ts`; `test_web_spot_grid_matches_core` koppelt das Rastfeld an den Kern.
- **Läufe lokal (Windows, Stand dieses Eintrags):**

| Lauf | vorher | jetzt |
|---|---|---|
| S1 | (−500, 325) bzw. (625, 150) 90°, d_min 10,83, ~230 s | (0, −50) 0°, machbar, d_min 10,83 mm, 0 coll/unreach, 72 s |
| Giebelwand, Grenze 400 mm | 30 Teile à 370 (oben 296), 194 s | gleich, alle bei (0, −50), d_min 10,83 mm, 108 s |
| Giebelwand, Grenze 1000 mm | 12 Teile 910/896, seitlich 90°, d_min 10,06, 801 s | gleich, alle bei (0, −50), d_min 10,83 mm, 410 s |

- **Checks lokal:** ruff grün; pytest core -n 2: 174 passed, 6 skipped, 1 failed (`test_traversal_symlink`, Windows
  ohne Symlink-Recht, wie bisher); web lint, typecheck, vitest 86 passed; e2e `params.spec.ts` 2 passed.
- **SPEC:** §5.4/3 (Druckplatz statt Platzierungssuche), §7 (`placement_override` auch für die Zerlegung), §10
  (Zeile Druckplatz) und Beschreibung S1 geändert; Tobias hat `spec/LOCKED` dafür kurz umbenannt, die Sperre steht
  wieder.
- **Offen:** Cloud-verify G1–G8 (Routine trig_01Mppn9LNZTtGyeKojKvzSkr; G3/G4/G7 mit neuen Platzierungen, Orakel
  für S2 und die Giebelwand mit 1000 mm).

### 2026-10-20 14:13 Cloud-verify Druckplatz
- Anlass: Druckplatz statt Platzierungssuche (0720722). Cloud-VM 4 vCPU, Python `/opt/fgc-venv`, Branch `v2/druckplatz`.
- Vorab: `pytest core -q -n 2` 221 passed, 2 skipped (339 s; `test_traversal_symlink` läuft hier grün); `ruff` grün;
  web ci/lint/typecheck/test grün (86 Tests).
- **Voller verify-Lauf: G1–G8 grün** (683 s gesamt, Bericht `runs/verify/report.json`), nichts zu beheben:

| Gate | Ergebnis | Laufzeit | Kernzahlen |
|---|---|---|---|
| G1 | grün | 9,0 s | FK/IK gegen Pinocchio |
| G2 | grün | 42,1 s | Kollisionsabstand gegen Coal |
| G3 | grün | 31,9 s, check 25,6 s | S1 bei (0, −50) mm, Gier 0, machbar, d_min 10,83 mm, 0 coll/unreach; Orakel d_min_lb 11,85 mm, Abdeckung 99,52 % |
| G4 | grün | S2 119,0 s, check 59,8 s; S3 44,1 s, check 67,2 s | S2 172 Teile, alle machbar, alle bei (0, −50) mm Gier 0, höchstes Modul 380 mm, d_min 10,83 mm; Orakel 4 Vertreter voll geprüft (Rest inhaltsgleich), d_min_lb 11,85 mm, 0 Kollisionen, Abdeckung ≥ 98,38 %, Tischplatte/Basis ohne Fehler; S3 bei (0, 330) nicht machbar, 75 783 Kollisionen, Orakel bestätigt 75 778 |
| G5 | grün | 27,5 s | fake_drcf S1 und S2, 0 Fehler |
| G6 | grün | 60,9 s | e2e grün inkl. `params.spec.ts` (Druckplatz); Screenshots unter `web/e2e/screenshots/` aktualisiert |
| G7 | grün | — | S1 31,9 s (≤ 180), S2 119,0 s (≤ 1800) |
| G8 | grün | 196,2 s | ruff, pytest core (177,6 s), web lint/typecheck/test |

- Vergleich zum Lauf 2026-10-19 19:15: S1 93 → 32 s, S2 303 → 119 s (Zerlegung 99 s, Höhensuche je Wandgruppe
  58 s statt ~101 s, da nur noch ein Platz geprüft wird). Orakel-d_min_lb unverändert 11,85 mm (vorher ≥ 10,01 mm).
- Geprüft auf Stand 0720722. Der SPEC-Commit aee7519 kam während des Laufs; er ändert nur SPEC-Text und die
  Beschreibung von S1, keine Schwelle und keine Szenario-Eingabe, daher kein erneuter Lauf.

### 2026-10-20 14:22 Giebelwand mit Modulhöhe höchstens 1000 mm am Druckplatz, Orakel-Bestätigung (Cloud, 4 vCPU)
- Szenario `/tmp/giebel_spot_h1000.json`: Kopie S2, `id` = `giebel_spot_h1000`, Wand `1AQAupaRP1txwK1AGiN61V`,
  `module_height_max_mm` = 1000, `expect` = {}, `limits.wall_time_s` = 10⁶. Stand 8e03d03 (Code wie 0720722).
- **Lauf: 345 s, Exit 0** (vorher 1095 s mit Platzierungssuche; Windows 410 s). Zerlegung 335 s, davon Höhensuche
  136 s, Export 9 s.
- **12 Teile, alle `machbar`, alle bei (0, −50) mm, Gier 0**: 9 × 600 × 200 × 910 mm (r0–r2), 3 × 600 × 200 ×
  895,7 mm (Oberreihe r3, schräge Oberkante). Höchstes Modul 910 mm (`bbox_P`). d_min (Planer) 10,83 mm, 0 Kollisionen,
  0 unerreichbar.
- **Orakel `verify.check_run`: BESTANDEN (0 Fehler, 70 s).** 2 Vertreter voll geprüft, die übrigen 10 inhaltsgleich
  (`same_as`, Hash):

| Vertreter | Samples | Kollisionen | d_min_lb Orakel | Abdeckung min | max. Schritt TCP / q |
|---|---|---|---|---|---|
| r0_c0 (910 mm, für r0–r2) | 105 296 | 0 | 11,85 mm | 99,52 % | 4,07 mm / 0,0049 rad |
| r3_c0 (896 mm, für r3) | 95 920 | 0 | 11,85 mm | 98,38 % | 4,07 mm / 0,0049 rad |

- Bahnabweichung ≤ 1,1·10⁻¹¹ mm, Achsabweichung ≤ 2,4·10⁻⁶°. Das Orakel weicht nicht ab; jedes Modul ist bestätigt.
- Zusatzlauf auf einer Kopie mit den S2-Erwartungen (prüft Wand, Tischplatte und Basis): Volumen der Teile
  1 269 264 902 mm³ gegen IFC 1 269 264 935 mm³, Überlappung 0, kein Fehler zu Tischplatte, Basis, Eignung oder
  Überhang. Die einzigen 3 Fehler betreffen die bewusst weggelassenen übrigen Wände („fehlt in summary.walls“).
- Gegenüber der Seitenlage (−450, 250)/(−625, 300), 90° (Orakel-d_min_lb 11,85/11,04 mm) liegt der Abstand am
  Druckplatz jetzt für beide Vertreter bei 11,85 mm.

### 2026-10-20 16:30 Durchgehender Strang mit Verbindern (Nutzerentscheidung Tobias)
- **Anlass:** Bericht an Tobias zu Hub, Pumpe und Verweilzeit. Bisher druckte v2 jeden Ring einzeln: Halt am
  Ringende (`radius` 0), Pumpe 0 V, Abfahrt 20 mm, Abheben auf z_lift, `movej`, Absenken, Anfahrt, Pumpe 5 V,
  `wait(t_tot)`. Gemessen: 7090 Wechsel in einem 100-Modul-Job, je 30 mm hoch, 5–6 Halte, die Pumpe jedes Mal aus
  und wieder an. Lehm verlangt eine kontinuierliche Bewegung bei gleichbleibendem Materialfluss. Antwort von
  Tobias: „A und B umsetzen“.
  - **A:** Prozesswerte ehrlich zeigen. `summary.json` nennt die tatsächlich genutzten Werte statt einer festen
    Liste, überschriebene Werte heißen „(Nutzerwert)“. Der Viewer zeigt den Druckstand nach dem tatsächlichen
    Fortschritt.
  - **B:** Ringe werden über Verbinder (`kind` = `link`) zu Strängen verbunden. Die Pumpe läuft im Strang durch,
    der Roboter hält im Strang nicht an. t_tot ist nur noch der Pumpen-Vorlauf einmal am Strangbeginn. Travel
    (retract, lift, transfer, lower, approach) gibt es nur zwischen Strängen. Neuer Parameter `link_max_mm`
    (60 mm, 0 = aus = alter Ablauf).
- **Entscheidung: Der Verbinder wird mitgedruckt.** Er ist die Gerade vom Ende eines Rings zum Start des nächsten,
  liegt über Material (nie über einer Öffnung) und steigt beim Schichtwechsel um h. Begründung: Ein senkrechter
  Schritt mit laufender Pumpe oder ein Halt ohne Abheben gibt einen Klecks. Eine gedruckte Gerade über Material
  hält den Fluss. Vertrag in 81d0f3b: SPEC §3, §5.2, §5.3, §5.5, §5.6, §6, §10, §11 (G3, G5) und ARTEFAKTE
  (Strang-Regeln, `toolpath.rings[r].link_next`, `zweig_wechsel_in_ringen` je Strang). Die Sperre von `spec/` und
  `verify/` hat Tobias dafür aufgehoben.
- **Umsetzung:** vier Branches, mit `--no-ff` in `v2/strang` gemergt, ohne Konflikte, ohne Korrektur-Commit.
  - **Kern** (`v2/strang-core`, d963a71):
    - `slicer.py`: `link_next` über `link_allowed` nach §5.3, Toleranz 0,01 mm.
    - `planner/params.py`: `link_max_mm` = 60 und `lambda_link` = 1,0.
    - `planner/plan.py`: Strang aus `_strand_start`, `_link`, `_close` und `_strand_end`. Ring r + 1 wird mit dem
      Zweig am Ende von r geplant. Der Strang bricht bei unerreichbar, Sprung oder Zweigwechsel, bei d < d_hard
      nach zwei Nachplanungen; dann folgt ein normaler Travel.
    - Bausteine in `planner/samples.py` (neu) und `densify.py`. `result.py` hat das Tail für die Höhensuche und
      zählt Zweigwechsel je Strang. Dazu `graph.py` und `decompose_plan.py`.
    - `timing.py`: ein Trapez je Strang, t_tot einmal. `params.py`: `link` in `PRINT_SPEED_KINDS`.
    - `selfcheck.py`: Prüfungen a und d für Verbinder. `pipeline.py`: `assumptions(params)` (Punkt A).
    - Tests: `test_strand.py` (14, neu), dazu `test_slicer.py` und `test_planner.py`.
  - **DRL** (`v2/strang-drl`, 900b364, im Kern enthalten):
    - `drl_steps.py` (neu): Schrittliste je Strang. Pumpe an und `wait(t_tot)` nach der Anfahrt, ein `movel` je
      Verbinder, `radius = min(r_blend, ½ Segment)` auch an Ringgrenzen, `radius` 0 nur am letzten `movel` des
      Strangs. Ungültige Verbinder lehnt der Emitter mit `ValueError` ab.
    - `drl.py`: Kopf mit „N Ringe in M Straengen (K Verbinder)“ und `link_max_mm`. v3: `movesx` nur für einen
      Strang aus einem Ring mit ≤ 100 Zielen, sonst `movel`.
    - `docs/doosan-drl.md`: nur die eigene Nutzung. Tests in `drl_plan.py`, `drl_checker.py` und `test_drl.py`.
  - **Orakel** (`v2/strang-verify`, fd3b1cc):
    - `verify/oracle/strand_rules.py` (neu, ohne Pinocchio): Schichtregel, Ablauf je Strang,
      Verbinder-Geometrie und Zweigwechsel je Strang.
    - `verify/fake_drcf/pump.py` (neu): Pumpe nur in `print`/`link`, Ein- und Ausschalten nur im Stillstand an
      Strangbeginn bzw. -ende, kein Halt im Strang, Wegpunkte mit Pumpe.
    - Angepasst: `run_checks.py`, `check_run.py`, `fake_drcf/check.py`, `content_hash.py`, `minirun.py`
      (Strang-Variante) und `conftest.py`.
    - Selbsttests: `selftest_strand.py` (21, neu), `selftest_check_run.py` (+8), `selftest_fake_drcf.py` (+6).
  - **Viewer** (`v2/strang-web`, df5d6f2):
    - Parameter `link_max_mm` „Verbinder bis“ (grundlegend). z_lift und An-/Abfahrt sind jetzt grundlegend.
      `t_tot_s` heißt „Pumpen-Vorlauf am Strangbeginn“.
    - `kind` `link` heißt „Verbinder“ (indigo) und hat einen eigenen Legendeneintrag.
    - Punkt A: `scene/progress.ts`, `scene/strand.ts` und `PrintedStrand.tsx`. Der Druckstand folgt dem
      tatsächlichen Fortschritt, die laufende Schicht erscheint als Raupe.
  - **Integration:** README (Abschnitt „Druckablauf: Strang mit Verbindern“, Annahmenliste).
- **Checks lokal** (Windows 11, Python 3.14 ohne Pinocchio und Coal):
  - `ruff check core verify` grün.
  - `pytest core -q -n 4`: 211 passed, 14 skipped (Pinocchio), 1 failed. Der Fehlschlag ist
    `test_traversal_symlink` (Windows ohne Symlink-Recht, wie bisher). `test_web_default_params_accepted` ist
    nach dem Merge grün.
  - web lint 0 Befunde, typecheck 0 Fehler, vitest 118 passed (16 Dateien).
  - `export-contracts` ist identisch mit `web/src/contracts/schemas`.
  - `verify/oracle/selftest_strand.py`: 21 passed.
  - Mit einem lokalen Pinocchio-Ersatz (FK aus `roboprint.robot`, also nicht unabhängig): `test_drl.py`,
    `test_strand.py` und `test_export.py` 47 passed, 0 skipped.
- **Messwerte** (lokal, Windows, je Lauf ein Prozess, vier Läufe parallel, Ordner `%TEMP%\strang-integration`;
  Stand e6fe85d). „Hub“ ist die größte TCP-Höhe zwischen dem letzten Druck-Sample eines Rings und dem ersten des
  nächsten, gemessen über dem Ringende:

| Lauf | Planung | Status, d_min | dauer_s | Stränge (Pumpe an) | retract / lift | `wait(` | Hub Ring- / Schichtwechsel |
|---|---|---|---|---|---|---|---|
| (a) Quader 600 × 200 × 150, Standard | 26,2 s | machbar, 10,83 mm | 427,2 s | 1 (29 Verbinder) | 1 / 1 | 1 | 0 / 10 mm (= h) |
| (b) wie (a), `link_max_mm` = 0 (alter Ablauf) | 27,4 s | machbar, 10,83 mm | 548,8 s | 30 | 30 / 30 | 30 | 30,1 / 30,1 mm |
| (c) S1 600 × 200 × 400 | 61,5 s | machbar, 10,83 mm | 1128,7 s | 1 (79 Verbinder) | 1 / 1 | 1 | 0 / 10 mm (= h) |
| (d) S1, `link_max_mm` = 0 (alter Ablauf) | 64,3 s | machbar, 10,83 mm | 1459,9 s | 80 | 80 / 80 | 80 | 30,3 / 30,3 mm |

  - Die Druckdauer sinkt um 22 % (Quader) bzw. 23 % (S1).
  - (b) und (d) treffen die Werte vor der Änderung genau (548,8 s und 1459,9 s, Messung des Kern-Agenten). Mit
    `link_max_mm` = 0 sind Trajektorie und DRL-Rumpf identisch mit dem alten Ablauf (Test im Kern).
  - Zweigwechsel überall 0. Wanduhr 29,5 / 31,0 / 65,6 / 67,5 s.
  - DRL von (a): Kopf „30 Ringe in 1 Straengen (29 Verbinder)“. `set_analog_output(ch=1, val=5.000)` und
    `wait(3.000)` stehen genau einmal nach der Anfahrt. Von 2132 `movel` haben 2128 im Strang `radius` 2,0, auch an
    allen 29 Ringgrenzen. `radius` 0 hat nur das letzte `movel` vor „Pumpe aus“; dann folgen retract und lift.
    Jeder Ring ist kommentiert („# Ring 3 (ueber Verbinder): Schicht 1, Schale 1, inner“). v3 ist gleich aufgebaut
    (`movel`, kein `movesx`, weil der Strang Verbinder hat).
  - Lokale Prüfungen ohne Pinocchio auf (a) bis (d), jeweils 0 Fehler:
    - `core/tests/drl_checker.py` und `verify/fake_drcf/check.check_program` (v2 und v3).
    - `selfcheck.check_part_dir`.
    - `strand_rules`: Schichtregel, Ablauf je Strang, Verbinder-Geometrie, Zweigwechsel gegen `summary`.
    - Verbinder in (a): 29, längster 42,43 mm (30·√2), Abweichung von der Geraden 3·10⁻¹² mm.
    - Die FK lieferte der Pinocchio-Ersatz (Abweichung zu `tcp` 3·10⁻¹³ mm). Die geprüfte Strang- und
      Pumpenlogik hängt davon nicht ab.
  - Zusatz des Kern-Agenten: S2 lokal 122,6 → 119,1 s, 172 Teile machbar. Stränge 262 → 4 (einer je Vertreter),
    dauer_s der Vertreter 4687,8 → 3605,8 s.
- **Nur in der Cloud prüfbar:**
  - Voller verify-Lauf G1–G8 mit Pinocchio und Coal.
  - `verify/check_run.py` auf S1, S2 und S3 (G3, G4) und `verify/fake_drcf` auf S1 und S2 (G5).
  - G6 (e2e; die Screenshots zeigen noch den alten Druckstand) und G7 (S1 ≤ 180 s auf 4 vCPU, lokal 63 s).
  - `pytest verify` mit echten Abständen, besonders `test_strand_minirun_passes` und die Strang-Negativfälle in
    `selftest_fake_drcf.py`.
  - `pytest core` ohne die 14 Pinocchio-Skips.
- **Offene Punkte der Umsetzer** (Entscheidung bei Tobias, wo nicht anders vermerkt):
  1. **`movesx` in v3:** SPEC §5.6/4 erlaubt Blöcke mit ≤ 100 Punkten. `movesx` hält aber am Blockende (kein
     Online-Blending), ein Strang aus mehreren Blöcken hielte also mitten im Strang. Der Emitter nutzt `movesx`
     deshalb nur für einen Strang aus einem Ring mit ≤ 100 Zielen. Die G5-Haltregel prüft nur `movel`. Die SPEC
     sollte das festschreiben.
  2. **Anschluss der Verbinder-Samples:** ARTEFAKTE („beginnen bzw. enden an diesen Punkten“) lässt offen, ob das
     erste `link`-Sample das Ringende wiederholt. Der Planer schreibt kein Duplikat: Das letzte `link`-Sample liegt
     genau auf dem ersten Wegpunkt von r + 1. Emitter und Orakel akzeptieren beide Lesarten.
  3. **`lambda_link` = 1,0** ist neu (Gewicht der Gelenkdistanz am Start eines verbundenen Rings) und steht nicht
     in SPEC §10. Der Wert erscheint in `summary.params` und im DRL-Kopf.
  4. **Höhensuche:** An jeder Schichtgrenze mit Verbinder plant der Planer zusätzlich das Strangende (retract +
     lift) als Tail für den Ausschnitt. Die Suche stoppt auch, wenn dieses Strangende nicht geht. SPEC §5.4 sagt
     dazu nichts. Ausschnitt = eigene Planung ist per Test belegt.
  5. **Weiche Bewertung:** Beim Verbinderversuch zählt ein kollidierendes Abfahren von r + 1 nur weich
     (Nachplanung, kein Strangbruch).
  6. **Unerreichbarer Ring:** Das Platzhalter-Sample (`print` direkt nach `lift`) verletzt die Ablaufregel. Das
     betrifft nur ohnehin nicht machbare Teile und war schon vorher so.
  7. **Strengere Orakel-Regeln, abgeleitet aus SPEC/ARTEFAKTE:**
     - kein Zweigwechsel über approach … retract eines Strangs (vorher nur `print`);
     - `radius` > 0 für jedes `movel` zwischen zwei Pumpenbewegungen;
     - kein `wait`/`mwait` im Strang außer dem Vorlauf;
     - `zweig_wechsel_in_ringen` muss exakt stimmen;
     - `fake_drcf` verlangt `toolpath.json` im Teilordner.

     Lokal erfüllen (a) bis (d) alle Regeln, in der Cloud können sie G3/G5 dennoch rot machen.
  8. **Ohne Gate-Kriterium, nicht geprüft:** v_print im Verbinder, Trapez je Strang mit t_tot einmal (G3 prüft
     nur geometrisch), ungenutzte `link_next`-Flags.
  9. **Viewer:**
     - „Schicht k fertig“ und die Timeline-Spur „Schicht“ zeigen weiter das Kollisions-k (Vertrag). Die Szene
       zeigt dagegen den tatsächlichen Druckstand. Im Travel zur Innenschale steht deshalb „1 fertig“, während
       die Szene 0 Schichten plus Raupe zeigt. Vorschlag: „Druckstand (Prüfung)“ oder eine Zeile „Gedruckt“.
     - „Strang“ (SPEC §3: Folge von Ringen) und „Strangbreite“ (Raupe) stehen nebeneinander im Panel.
     - `web/fixtures/run_demo` hat keine Verbinder; ein Strang-Fixture gibt es nur in den Unit-Tests.
  10. **Probehöhe:** `planner/placement.probe_points` nutzt fest +30 mm als Probehöhe für den Platzierungs-Score.
      Das ist eine Heuristik, nicht z_lift; bewusst unverändert.
- **Nacharbeit Gegenprüfung** (2ed65e1, e8ebca7, 21a9e72, 41f18e1): G5 (`pump.py`) meldet den Halt jetzt auch
  hinter einem wirkungslosen Pumpe-an, jeden Pumpenbefehl ohne Zustandswechsel im Strang und `wait` am
  Strangende vor Pumpe aus (README korrigiert). `check_run` prüft `link_max_mm` gegen Szenario bzw. 60 mm statt
  der Selbstauskunft. Die Selbstprüfung meldet Ringe ohne Druckabschnitt, Schichtsprünge ≠ 0/1 und Verbinder bei
  `link_max_mm` = 0. `zweig_wechsel_in_ringen` zählt über unerreichbare Samples hinweg wie das Orakel (offen: die
  Formulierung in ARTEFAKTE eindeutig machen). Kein Befund: Orakel importieren `roboprint` nicht. Lokal: pytest core
  214 passed (nur `test_traversal_symlink`, Windows), `selftest_strand.py` 23 passed, ruff und web grün.

### 2026-10-20 17:40 Cloud-verify Strang
- Anlass: Abnahme des durchgehenden Strangs mit Verbindern (Stand 99c802c). Cloud-VM 4 vCPU, Python
  `/opt/fgc-venv` (Pinocchio, Coal), Branch `v2/strang`.
- Vorab:
  - `pytest core -q -n 2`: 255 passed, 2 skipped (322 s), jetzt ohne die 14 Pinocchio-Skips.
  - `ruff check core verify` grün; web ci/lint/typecheck grün, vitest 118 passed (16 Dateien).
  - `pytest verify -q -n 2`: 90 passed, **5 failed**, alle am Mini-Lauf mit Seed J1 = −90°. Das ist der bekannte
    Gate-Einwand vom 19.10., keine Folge der Strang-Änderung. Mit Seed J1 = +90° sind alle 95 grün, auch
    `test_strand_minirun_passes` und die Strang-Negativfälle in `selftest_fake_drcf.py`. Belege und Vorschlag unter
    „Gate-Einwände“. Nichts an `verify/` geändert.
- **Voller verify-Lauf: G1–G8 grün** (556 s gesamt, Bericht `runs/verify/report.json`), nichts zu beheben:

| Gate | Ergebnis | Laufzeit | Kernzahlen |
|---|---|---|---|
| G1 | grün | 6,0 s | FK/IK gegen Pinocchio |
| G2 | grün | 33,9 s | Kollisionsabstand gegen Coal |
| G3 | grün | 23,6 s, check 19,1 s | S1 machbar, d_min 10,83 mm, 0 coll/unreach; 1 Strang, 79 Verbinder, längster 42,43 mm, Abweichung von der Geraden 3,0·10⁻¹² mm; Zweigwechsel im Strang 0; Orakel d_min_lb 11,85 mm, Abdeckung 99,52 %, Bahnabweichung 5·10⁻¹² mm |
| G4 | grün | S2 91,4 s, check 39,1 s; S3 30,9 s, check 72,9 s | S2 172 Teile, alle machbar, d_min 10,83 mm; Wandvolumen ± 3·10⁻⁶ %, Überlappung 0; Orakel 4 Vertreter voll geprüft (Rest inhaltsgleich), d_min_lb 11,85 mm, 0 Kollisionen, je Vertreter 1 Strang, Zweigwechsel 0; S3 nicht machbar, 70 469 Kollisionen, Orakel bestätigt 70 464 |
| G5 | grün | 16,7 s | fake_drcf S1 und S2 (v2 und v3), 0 Fehler: Pumpe nur im Strang, an nur am Strangbeginn, aus nur am Strangende, kein Halt im Strang |
| G6 | grün | 52,5 s | e2e 10 passed; Screenshots unter `web/e2e/screenshots/` aktualisiert (Druckstand nach tatsächlichem Fortschritt, Legende „Verbinder“) |
| G7 | grün | — | S1 23,6 s (≤ 180), S2 91,4 s (≤ 1800) |
| G8 | grün | 169,7 s | ruff, pytest core (153,5 s), web lint/typecheck/test |

- **Kennzahlen Strang** (aus `runs/verify`, `check.json` des Orakels und `program.v2.drl`; „Pumpe an“ =
  `set_analog_output(ch=1, val=5…)`, `wait(` ohne Kommentarzeilen):

| Teil | Ringe | Stränge | Verbinder | längster | max. Abweichung Gerade | dauer_s | Pumpe an | `wait(` | Orakel d_min_lb | Abdeckung |
|---|---|---|---|---|---|---|---|---|---|---|
| S1 box_01 | 80 | 1 | 79 | 42,43 mm | 3,0·10⁻¹² mm | 1128,7 s | 1 | 1 | 11,85 mm | 99,52 % |
| S2 house_left_r0_c0 | 74 | 1 | 73 | 42,43 mm | 3,0·10⁻¹² mm | 1044,5 s | 1 | 1 | 11,85 mm | 99,52 % |
| S2 house_left_r9_c0 | 53 | 1 | 52 | 42,43 mm | 3,0·10⁻¹² mm | 702,3 s | 1 | 1 | 11,85 mm | 98,38 % |
| S2 house_right_back_r0_c0 | 76 | 1 | 75 | 42,43 mm | 3,0·10⁻¹² mm | 1072,5 s | 1 | 1 | 11,85 mm | 99,52 % |
| S2 house_right_back_r5_c0 | 59 | 1 | 58 | 42,43 mm | 3,0·10⁻¹² mm | 786,5 s | 1 | 1 | 11,85 mm | 98,38 % |

  - S1 trifft die lokalen Werte genau (1 Strang, 79 Verbinder, dauer_s 1128,7 s). Summe der vier S2-Vertreter
    3605,8 s wie lokal.
  - `set_analog_output(ch=1, val=0.0)` steht in S1 viermal: Prolog, Strangende, Abschluss- und Fehlersequenz.
- Vergleich zum Lauf 2026-10-20 14:13: S1 31,9 → 23,6 s, S2 119,0 → 91,4 s, gesamt 683 → 556 s (weniger Travel zu
  planen und zu prüfen). Orakel-d_min_lb unverändert 11,85 mm. S3: 75 783 → 70 469 Kollisionen (Strang statt
  Einzelringe), Orakel bestätigt 70 464 (vorher 75 778).
- Offene Punkte der Umsetzer (Eintrag 16:30, Punkte 1–10) bleiben beim Nutzer; die Cloud-Prüfung hat keinen davon
  rot gemacht.

### 2026-10-21 09:15 Druckmuster-Nachtlauf (Branch `v2/muster`, Draft-PR nach `v2/strang`)
- Auftrag `docs/muster/AUFTRAG.md` mit Nutzer-Nachtrag 18:20 (Outfill = Sollbruchstellen nach Foto,
  parametrischer 2D-Musterersteller). Bericht: `MORGENBERICHT-MUSTER.md`; Verlauf und Belege:
  `MUSTER-PROGRESS.md`.
- Neu: Musterkern `core/src/roboprint/patterns/` (parametrische Segmentmuster mit Kontakten), 17 Vorlagen in
  7 Familien (Fugenwand mit Rautenkette als Empfehlung), Musterersteller (API `/api/patterns*`, CLI
  `pattern-preview`, Web-Reiter „Muster“), Einbau in Slicer, Planer, Timing und DRL (opt-in; ohne Muster ist
  S1 bitgleich), Orakel `verify_muster/` (M1–M7), Runner `scripts/verify_muster.py` (Vorschlag G9),
  12 Testdruck-Programme, Musterkatalog, Parameterstudie.
- `scripts/verify.py` voll (06:28): G1–G8 grün, Exit 0.
- Stillstand 06:52–08:30 nach vollem Datenträger (Worktrees fertiger Agenten); Lehre: Worktrees und Laufordner
  nach dem Merge sofort löschen.
- Gate-Einwände (G3-Abdeckung gegen Muster) und drei Weichen stehen im Morgenbericht.

### 2026-10-21 10:45 Viewer: Module gleicher Geometrie zusammengefasst
- Wunsch Tobias: In der Simulation stehen zu viele Module; gleiche Geometrien zusammenfassen, die Module der Gruppe
  erst auf „Details“ zeigen.
- Grundlage ist `summary.parts[].same_as` (Kern, `export.group_parts`: gleiche Geometrie und Platzierung, also
  dieselbe Bahn und Prüfung). Kein Vertragswechsel.
- Neu: `web/src/state/partGroups.ts` (`groupParts`, `groupOf`; Kopie mit `same_as` ins Leere bleibt eigene Gruppe,
  fehlendes `same_as` aus alten Läufen = eigener Repräsentant) und `components/GroupMembers.tsx` („n Module gleicher
  Geometrie“, „Details anzeigen“ listet die Module, Klick wählt eines).
- Simulation: ein Knopf je Geometrie (Repräsentant), Hinweis „30 Module, 2 verschiedene Geometrien“; ist eine Kopie
  gewählt, bleibt ihre Gruppe markiert und „Ausgewähltes Teil“ nennt den Repräsentanten.
- Zerlegen & prüfen: Teileliste ebenso eine Zeile je Geometrie (sonst 172 gleiche Zeilen bei S2). Wandraster und
  Export bleiben je Modul (Lage in der Wand, DRL je Modul).
- Testids der Repräsentanten unverändert (`sim-part-*`, `part-*`), Fixture `run_demo` ohne Kopien sieht aus wie
  vorher.
- Prüfung lokal: web lint, typecheck, vitest 24 Dateien/173 Tests grün (neu `partGroups.test.ts`,
  `SimulationStep.test.tsx`); e2e `shell.spec.ts` und `player.spec.ts` grün; Sichtprüfung mit
  `runs/local/giebel_spot_h400` (30 Module → 2 Zeilen, Kopie wählbar, Wiedergabe lädt).
- Befund nebenbei, nicht behoben: `/api/pattern-report/layer` liefert 500 für alte Läufe unter `runs/local/`, weil
  deren `toolpath.json` noch kein `link_next` hat (`pattern_report._layer_path`, KeyError). Neue Läufe betrifft das
  nicht.

### 2026-10-21 11:40 Export: Bahnpunkte als CSV für Grasshopper
- Wunsch Tobias: neben dem DRL die Punkte der Bahnen so exportieren, dass er sie in Grasshopper weiterverwenden kann.
- Neu: `core/src/roboprint/points_export.py` (`csv_export`, `write_csv`, `ring_strands`). Eine Zeile je
  Toolpath-Wegpunkt: `x,y,z,part,strand,layer,ring,shell,kind`, Kopfzeilen mit `#` (Frame, Lauf, nicht machbare
  Teile). Frames P, L (Standard), W, B; B ist das `posx` des DRL (`ref = DR_BASE`).
- Strang je Ring aus der Trajektorie nach der Regel von `drl_steps`, nicht aus `link_next` (der Planer kann
  Verbinder verwerfen). Aus trajectory.json (> 20 MB je Teil) werden nur `kind` und `ring` geschnitten, ganz
  geparst nur als Rückfall. Kopien (`same_as`) lesen Toolpath und Stränge des Repräsentanten einmal.
  Lauf `jobs/fa944a7370f6` (100 Module): 1 000 860 Zeilen, 59 MB, 0,9 s.
- Keine Orientierung in der CSV: Toolpath-Quaternionen sind nominal (ψ = 0), die geplante Gierdrehung steht nur in
  Trajektorie und DRL.
- API `GET /api/export/points.csv?run_id=&frame=&part_id=` (Streaming, Dateiname im Content-Disposition) und
  `GET /api/export/grasshopper.py`; CLI `roboprint export-points <lauf> --frame --part --out`.
- Viewer: Export-Schritt, Abschnitt „Punkte für Grasshopper“ (`components/PointsExport.tsx`) mit Koordinaten
  (Wand/Modul/Arbeitsplatz/Roboter), Modulwahl (Standard alle) und Hinweis, wenn Module übereinanderliegen.
  Knöpfe sekundär, die Hauptaktion bleibt der DRL-Download. ApiPort um `pointsCsvUrl`, `grasshopperScriptUrl`.
- Grasshopper-Skript `docs/grasshopper/roboprint_punkte.py` (Rhino 8 Python 3 und Rhino 7 IronPython):
  Bäume `points` {Modul; Schicht; Ring}, `rings`/`kinds`/`shells` {Modul; Schicht}, `strands` {Modul}. Anleitung
  `docs/grasshopper/README.md`. In Rhino selbst nicht getestet, nur mit Attrappen für RhinoCommon/Grasshopper
  (100 Module → 70 990 Ringe, 100 Stränge).
- Tests `core/tests/test_points_export.py` (14): Frame B ⊂ movel-Ziele des DRL (< 2 µm), W = Toolpath, L setzt zwei
  Module in ihren Wandabschnitt, Strangzahl = Pumpe-an im Programm (mit Verbindern 1, mit link_max_mm 0 je Ring
  einer), API, CLI. Web `PointsExport.test.tsx` (4).
- Prüfung lokal: ruff core verify, pytest test_points_export, web lint, typecheck, vitest 25 Dateien/177 Tests grün;
  Sichtprüfung im Browser (1280 × 800, kein Überlauf), Download von CSV und Skript über den Vite-Proxy.
  `scripts/verify.py` nicht gelaufen (keine Gate-relevante Änderung an Planung, DRL oder Viewer-Ablauf).
- Offen: Gebäudelage (globale IFC-Koordinaten) als Frame; dafür fehlt `T_GL` im Laufordner.

### 2026-10-21 10:30 Muster: Wandberührung, Ziel-Füllgrad, Infokacheln
- Wunsch Tobias (Bild Rautenkette 600 × 200): Die äußeren Schleifen berühren die Wand nicht. Gewünscht eine
  Funktion, die das herstellt und beim Verstellen anderer Regler hält (Knopf an/aus), ein Ziel-Füllgrad in %, für
  den das Programm die Parameter findet, und Füllgrad samt weiteren Kennzahlen als Infokacheln beim Entwerfen.
- **Wandberührung** (`fugenwand`, Bool-Regler `wall_contact`, Standard aus, also Gates und Presets unverändert):
  Ohne liegt die äußere Rautenspitze bei F/4 vom Ende, Spalt F/4 + δ/2 − w/2 − w (600 × 200, F = 200: 19,5 mm).
  Mit ihr folgt die Teilung aus der Modullänge: m Rauten, s = (L − w − δ)/m, äußere Spitzen im Kontaktabstand δ
  vor den Endkappen (Kontakt `shell`). Die äußere Hälfte der Endraute ist ≥ 61 mm (w = 30), damit der erste
  Fugenhaken mit vollem Radius passt; symmetrisch gab es r = 27 mm und 50 M6-Warnungen. Mit Gurt: Endknoten an die
  Kappe. `meta.wall_gap_mm` bzw. `metrics.wall_gap_mm` meldet den Spalt (mit Kontakt −1 mm). 600 × 200, 1000 × 300,
  1200 × 365 mit F = 200/250/300: ein Strang, 0 Fehler, 0 Warnungen, größte Zelle 33–41 % kleiner.
- **Füllgrad** (`patterns/fill.py`, `metrics.fill_ratio`): Vereinigung der Raupen ∩ Querschnitt / Querschnitt.
  Dazu `metrics.print_time_per_m_height_s`.
- **Ziel-Füllgrad** (`solve_fill`, `POST /api/patterns/solve`): Raster und Verfeinerung über die Füllgrad-Regler
  des Musters (`Pattern.fill_params`, neu im Registry-Dekorator und in `PatternInfo`; Fugenwand: Feldlänge,
  Knotenlänge, Spitzenlänge; Wellen, Waben, Doppelwelle, Außenwelle je 1–2 Regler). Gültig nur ohne Regelfehler
  und ohne Rückfall; ±0,5 Prozentpunkte; innerhalb der Toleranz gewinnen weniger Warnungen; `alternative` nennt die
  beste Variante ohne Warnungen. Andere Regler (auch `wall_contact`) bleiben. 0,2–6,5 s je Suche. Die Rautenkette
  ist stufig (ganze Rautenzahl): Nicht jedes Ziel ist ohne Warnungen erreichbar, die Antwort nennt dann den
  nächsten Wert und den gefundenen Bereich (z. B. 600 × 200 mit Wandberührung 63–88 %).
- **Viewer**: Kasten „Ausfüllung“ (`pattern/FillSection.tsx`): Umschaltknopf „Wandberührung an/aus“, Ziel-Füllgrad
  mit „Parameter finden“, Ergebnis, „Variante ohne Warnungen übernehmen“, Grund am deaktivierten Knopf. Infokacheln
  über der Vorschau, angeheftet: Füllgrad, Wandberührung, Druckzeit (je Schicht, je m Wandhöhe), Material, Regeln.
  Robust gegen einen API-Server älteren Stands (fehlende Felder → „–“ statt Absturz).
- Tests: `core/tests/test_patterns_fill.py` (26, geprüft an den Bahnpunkten und shapely-Flächen),
  `test_api_patterns.py` (+3), Web `PatternBuilder.test.tsx` (+5), `patternStore.test.ts` (+2),
  e2e `web/e2e/muster-fuellung.spec.ts` (neu). Doku `docs/muster/fugenwand.md` (Abschnitt „Wandberührung“, Bilder),
  `docs/muster/ERSTELLER-WEB.md`.
- Prüfung lokal: ruff core verify grün; pytest core 1121 grün, 7 rot aus der Umgebung (5 × `pinocchio` fehlt lokal,
  Symlink-Recht unter Windows, Zeitstempel im S5-IFC); web lint, typecheck, vitest 25 Dateien/184 Tests grün.
  Sichtprüfung im Browser gegen den neuen Kern (eigener Server auf Port 8766): Spalt 19,5 mm → berührt, Ziel 75 % →
  75,1 % (mit Warnungen) bzw. 75,7 % ohne Warnungen per Knopf. Das neue e2e lief lokal nicht: Auf Port 8765 läuft
  ein fremder API-Server alten Stands, den Playwright wiederverwendet. `scripts/verify.py` nicht gelaufen
  (lokal ohne Pinocchio nicht aussagekräftig); G6/G8 beim nächsten Cloud-verify.

### 2026-10-21 14:25 Entwicklung: dev.ps1 räumt alten API-Server weg
- Anlass: Tobias sah im Musterersteller weder „Wandberührung“ noch Füllgrad-Regler. Auf Port 8765 lief ein
  `roboprint serve` von 10:18 (alter Stand, `/api/patterns/solve` → 404), im Hintergrund aus einer anderen
  Claude-Sitzung gestartet, daher per Strg+C im eigenen Terminal nicht zu beenden. `dev.ps1` startete trotzdem:
  Der neue Server scheiterte am Port (WinError 10048), Vite lief weiter und leitete `/api` an den alten Server.
  Zwei verwaiste Vite-Server hielten zusätzlich 5173 (neuer Vite wich auf 5174 aus). Alle drei beendet.
- `scripts/dev.ps1`: Hält ein `roboprint serve` den Port 8765, wird er vorher beendet (mit Meldung); hält ihn ein
  anderes Programm, bricht das Skript mit PID und Befehlszeile ab. Vite startet erst, wenn der Server lauscht;
  endet der Server vorher, bricht das Skript ab. Beendet wird per `taskkill /T`, weil die venv-`python.exe` unter
  Windows ein Starter mit Kindprozess ist und `Stop-Process` nur den Starter traf (der Kind-Server hielt den Port).
- Geprüft: simulierter Altserver (`-m roboprint serve`) → ersetzt, neuer Katalog mit `fill_params` und
  `wall_contact`, `/api/patterns/solve` → 422; fremder `http.server` auf 8765 → Abbruch, Prozess unberührt (der
  erste Entwurf traf ihn, weil der Repo-Pfad `RoboPrintIFC` auf `roboprint` passte; Muster jetzt `roboprint serve`).

### 2026-10-21 15:25 Viewer-UX: Kopfzeile, Schrittlayout, Kontrast, Icons (Paket 1a)
- Auftrag: freigegebenes UX-Redesign („ja erarbeite das“), Paket 1a von mehreren. Vorlage sind die Artboards Main,
  Modell, Einrichten (Kopf/Fuß), Musterwerkstatt (Kopfzeile).
- **Eine Navigation:** Die vier Schritte stehen jetzt in der Kopfzeile (`components/StepNav.tsx`, ersetzt
  `StepperBar.tsx`): Haken oder Nummer im Kreis, Name, Statuszeile „aktuell“ (grüne Schrift), „veraltet“
  (orange), „fehlt: erst zerlegen“ (grau, ganzer Satz im Tooltip), während eines Jobs „rechnet · 48 %“ mit
  Spinner. Gesperrte Schritte sind `aria-disabled` statt `disabled`, damit sie per Tastatur erreichbar bleiben und
  der Grund lesbar ist; aktiver Schritt `aria-current="step"`. Die Stepper-Zeile über der 3D-Ansicht ist weg,
  Kopfzeile 60 px (`AppHeader.tsx`, `HEADER_HEIGHT`). Kurzgrund und ganzer Satz kommen aus einer Quelle
  (`stepper.ts`: `stepBlock`, `stepLine`; `stepBlockedReason` bleibt der ganze Satz).
- **Musterwerkstatt als Werkzeug:** Der Reiter „Ablauf | Muster“ entfällt; ein Umschaltknopf „Musterwerkstatt“
  (`view-pattern`, `aria-pressed`) in der Kopfzeile. In der Werkstatt bleiben die Schritte sichtbar, ein Klick
  führt in den Ablauf auf diesen Schritt; oben in der Seitenleiste „Zurück zu <Schritt>“ (`view-flow`).
  `?view=muster` bleibt. Knopf heißt jetzt „Für Lauf übernehmen“, UI-Texte „Musterersteller“ → „Musterwerkstatt“.
- **Schrittlayout** (`components/StepLayout.tsx`): Kopf mit Titel und einem Satz zum Stand
  (`state/stepSummary.ts`), Inhalt scrollt allein, Fuß mit der Hauptaktion und dem Grund bleibt immer sichtbar.
  Alle vier Schritte umgestellt, Inhalte sonst unverändert (spätere Pakete): Modell „Gewählt: …“ und
  `to-decompose`; Zerlegen `start-job` (mit Lauf „Neu prüfen“, zweitrangig, wenn der Lauf aktuell ist) und
  `to-simulation`; Simulation `to-export`; Export neue Hauptaktion „Alle n Programme herunterladen (ZIP)“
  (`components/ExportAll.tsx`, `export-all`), nur machbare Module, die Zeile darunter nennt die fehlenden. Dafür
  `state/zip.ts`: ZIP ohne Kompression nach APPNOTE (keine neue Abhängigkeit), CRC-32 gegen den IEEE-Prüfwert
  getestet, Archiv zusätzlich mit Pythons `zipfile.testzip()` gegengeprüft.
- **Kontrast** (`web/src/theme.ts`, an `MantineProvider` per `cssVariablesResolver`): `primaryShade` 8 (Blau 8
  weiß 5,0 : 1 statt 3,6 : 1), `autoContrast` mit Leuchtdichte-Schwelle 0,19, damit jede Farbe der Stufen 8/9 als
  gefüllte Fläche ≥ 4,5 : 1 erreicht (Grün 8 bekommt schwarze Schrift 6,1 : 1, Rot 8 bleibt weiß 4,5 : 1).
  Mantines Grün/Gelb/Orange/Türkis/Limette haben keine Stufe, die als Schrift auf Weiß 4,5 : 1 schafft; im
  Hellmodus sind `-text`, `-light-color`, `-outline` deshalb `color-mix` der Stufe 9 mit Schwarz (Grün 6,3 : 1),
  Rot/Blau/Cyan Stufe 9. „dimmed“ hell Grau 7 (8,2 : 1), dunkel zwischen Dunkel 1 und 2 (vorher 4,0 : 1),
  Fehlerschrift dunkel Rot 4. Kein Hex im Code; `theme.test.ts` rechnet alle Paare nach WCAG nach.
  `STATUS_COLOR.veraltet` ist jetzt Orange (Leitbild-Artboard).
- **Icons:** `components/icons.tsx` mit dem gemeinsamen `Svg` (aus `ParamIcons.tsx` verschoben) und Haken,
  Warnung, X, Mond, Sonne, Play, Pause, Anfang/Ende, Zurücksetzen, Chevron, Pfeile, Download, Kopieren, Extern,
  Musterwerkstatt, Start-/Endmarke. Alle Zeichen-Icons (☾ ☀ ⏮ ▶ ⏸ ⏭ ↺ ✓ ○ □ →) ersetzt; „↔“ und „×“ bleiben als
  Text.
- **Fehler behoben:** Wandgrund „… Andere Wand wählen.“ stand doppelt, wenn der Grund die Handlung schon
  enthielt (Fake-API). Jetzt `wallReasonText` in `state/stepSummary.ts`, mit Test.
- Kopfzeile bei 1280 px mit laufendem Job: Stufenname der Job-Leiste und die Trennstriche zwischen den
  Schritten erst ab 1408 px (`visibleFrom="xl"`), sonst wurden die Schrittnamen abgeschnitten. Auf „Zerlegen &
  prüfen“ ist die Job-Leiste ausgeblendet; dort steht der Fortschritt im Schritt selbst.
- Tests: neu `theme.test.ts`, `state/stepSummary.test.ts`, `state/zip.test.ts`; `stepper.test.ts` (+2),
  `App.test.tsx` (Kopfzeile, Werkstatt-Umschalter, Fuß-Aktionen). e2e angepasst, wo die Struktur sich änderte:
  `view-switch`/`aria-selected` → `view-pattern` mit `aria-pressed` (muster, muster-ablauf); params.spec wartet vor
  dem Ziehen auf die fertig aufgeklappte Gruppe (sonst scrollt Chrome den noch animierenden Accordion-Kasten mit,
  und das Feld springt danach um 42 px; die neue Seitenleiste machte das Rennen sichtbar). g6.spec unverändert,
  alle dort genutzten Testids (`step-*` mit `data-status`, `to-*`, `start-job`, `download-*-v2`, `view-*-v3`,
  `player-*`, `collision-*`) sind an ihren Elementen; `view-pattern`/`view-flow` enden nicht auf `-v3`.
- Prüfung lokal: web lint, typecheck, vitest 28 Dateien/204 Tests grün; e2e shell, params, player, scene, start,
  muster, muster-ablauf, muster-fuellung (13) grün gegen Fake bzw. echte API. Sichtprüfung 1440 × 900 und
  1280 × 800, hell und dunkel, `?fake=1` und `?fake=ok`: Start, Modell, Einrichten, Rechnet (auch aus der
  Werkstatt), Ergebnis, Simulation, Export, veraltet; kein horizontaler Überlauf; ZIP-Download geprüft.
- Offen: G6 im nächsten Cloud-verify (lokal fehlen `runs/verify/S1`, `S3`). Die Job-Leiste wird in Paket 1b zur
  Job-Pille; der Fortschritt „Rechnet“ zieht in einem späteren Paket in die Hauptfläche, StaleBanner und
  Dialektwahl ebenso. Die Wandliste zeigt Projektname und Wandzahl noch doppelt (Kopfsatz und Liste).

### 2026-10-21 16:20 Viewer-UX: Rückmeldungen und Ladezustände (Paket 1b)
- Auftrag: Paket 1b des freigegebenen UX-Redesigns, Vorlage die Artboards „Rückmeldungen“ und „Ladezustände“.
  Baut auf 1a auf (Kopfzeile, StepLayout, Icons). Einzige neue Abhängigkeit: `@mantine/notifications` 7.17.8
  (exakt; bringt `@mantine/store` und `react-transition-group` mit).
- **Meldungen unten rechts** (`components/notify.tsx`): eine Regel für alle. Erfolg und Hinweis schließen nach 5 s,
  Warnung nach 8 s, Fehler bleiben; jede Meldung hat einen nächsten Handgriff, Fehler „Erneut starten“ und den
  Rohtext nur unter „Details anzeigen“. Sie stehen links neben der Seitenleiste (`--app-shell-aside-offset`), damit
  sie nie deren Fuß mit der Hauptaktion verdecken. Meldungen gibt es nur für Ereignisse abseits des Handlungsorts:
  Ende einer Rechnung (fertig → Erfolg „Prüfung fertig: x von n machbar“, mit Problemen → Warnung mit den Modulen,
  fehlgeschlagen → Fehler, abgebrochen → Hinweis) und „Für Lauf übernehmen“ (die Ansicht wechselt; mit
  „Rückgängig“). Steht man auf „Zerlegen & prüfen“, gibt es keine Meldung: Das Ergebnis steht dort, und kommt man
  dorthin, schließt sich die Meldung zum Job.
- **Genau eine Meldung je Job:** Der Store setzt je Job genau einen Ausgang (`jobOutcome`, `seq` = Jobnummer;
  `state/jobOutcome.ts`). `subscribeJobOutcome` meldet nur Änderungen der `seq`, nie den Stand beim Abonnieren;
  Neu-Rendern, erneutes Einhängen (StrictMode) und Wegklicken lösen nichts aus. Getestet am Store mit Fake-API und
  an der Komponente (`JobFeedback.test.tsx`: neu eingehängt → keine zweite Meldung).
- **Job-Pille in der Kopfzeile** (`components/JobPill.tsx`, ersetzt `JobBar.tsx`): läuft → Spinner, Stufe (ab
  1408 px), schmaler Balken, Prozent, Abbrechen; Klick führt zu „Zerlegen & prüfen“. Fertig → „Fertig: x von n
  machbar · Ergebnis ansehen“ (Orange bei Problemen), bis man sie anklickt oder wegklickt; fehlgeschlagen → Rot mit
  „Details“ (führt zum Fehler im Schritt). Unter 1408 px nur die Kurzform, sonst kürzte die Kopfzeile bei 1280 px die
  Schrittnamen (geprüft). Bildschirmleser hören Start und Ende über eine `aria-live`-Zeile, nicht jedes Prozent.
  Testids `job-pill` (mit `data-state`, `data-tone`), `job-pill-open`, `-cancel`, `-dismiss`; `job-progress` und
  `job-cancel` bleiben am Fortschritt im Schritt.
- **Zeitregel** (`components/timing.ts`): `useDelayedFlag(busy, 300)` zeigt Ladezustände erst nach 0,3 s;
  `useFlash` für kleine Bestätigungen am Element. Verwendet für Modell-Laden, Bahn-Laden (Szene und Wiedergabe),
  Schichtvorschau und Musterwerkstatt.
- **Start:** `ApiPort.health()` (echt `GET /api/health`, Fakes sofort). Die App erscheint nach der Antwort; dauert
  sie > 0,3 s, ein ruhiger Startbildschirm „Rechenkern wird verbunden …“. Antwortet der Kern nicht (oder nach 8 s
  nicht), die Seite „Rechenkern nicht erreichbar“ mit `scripts/dev.ps1`/`dev.sh`, „Erneut versuchen“ (zusätzlich
  alle 5 s von selbst), „Mit Beispieldaten weiter“ (dieselbe Adresse mit `?fake=1`) und dem Rohfehler ausklappbar
  (`components/StartScreen.tsx`). Robotermodell-Fortschritt gibt es beim Start nicht: Der Roboter lädt erst mit
  einem Lauf. start.spec und g6.spec laden `/` gegen die echte API und warten ohnehin auf ihre Elemente.
- **Modell:** Platzhalterzeilen, Stufentext und laufender Balken, solange das IFC gelesen wird (nach 0,3 s), dazu in
  der 3D-Ansicht „Modell wird gelesen“ mit Dateiname (`components/SceneLoading.tsx`, in der Simulation „Bahn P01
  wird geladen · n Bahnpunkte“). Leerzustand „Noch keine Wände“ ohne Projekt. Fehler beim Öffnen mit „Erneut
  versuchen“ (öffnet die zuletzt gewählte Quelle; ohne Beispielliste lädt es diese neu). Behoben: Ein
  Direkteinstieg mit unbekanntem Lauf zeigte seinen Fehler nur im nie erreichten Schritt Simulation; jetzt auch im
  Modell.
- **Musterwerkstatt:** Rechnet die Vorschau länger als 0,3 s, bleiben die alten Werte gedämpft stehen (Kacheln
  verblassen, Vorschau halbtransparent mit Balken), oben „rechnet neu, alte Werte bleiben stehen …“.
  `pattern-busy` steht weiter im DOM, solange gerechnet wird (die e2e-Specs warten darauf), sichtbar erst nach 0,3 s.
- **Gemeinsame Bausteine** (`components/common.tsx`): `ErrorNote` mit Überschrift (erster Satz, was passiert ist;
  `splitMessage` kennt Abkürzungen wie „z. B.“), Handlung, „Erneut versuchen“ und ausklappbarem Rohtext; verdrahtet
  bei Job, Modell, Export, ZIP, Wiedergabe, Schichtvorschau, Musterkatalog und Mustervorschau (die Testids
  `pattern-retry` und `pattern-catalog-retry` sitzen jetzt am Knopf in der Notiz). `Reason` mit Weg zum fehlenden
  Schritt („Erst eine Wand wählen. Zum Modell“; `StepBlock.target` in `stepper.ts`). `EmptyState` für Simulation
  und Export ohne Lauf. `CopyButton` („Kopiert“ 2 s) an der DRL-Vorschau.
- **Veraltet** (`components/StaleBanner.tsx`, `state/staleDiff.ts`): Das Banner nennt, was sich seit der Rechnung
  geändert hat („Druckgeschwindigkeit 100 → 120 mm/s“, „Wand: box → Wand 2“, „Muster: Kein Muster → Sinuswelle“,
  höchstens vier, dann „und n weitere“), mit „Neu prüfen“ (startet und führt zu „Zerlegen & prüfen“; dort steht
  es schon im Fuß und fehlt im Banner) und „Änderungen zurücknehmen“ (`revertToRun`: Wand, Einstellungen und Muster
  des Laufs). Dafür speichert die Laufbasis jetzt Einstellungen und Musterwahl (`makeBasis`); vorher gab es nur den
  Fingerabdruck. Der Musterkatalog ist optional (`usePatternStoreOptional`), damit Schritte auch ohne
  Muster-Provider rendern (Tests).
- **Bestätigungen am Element:** DRL-Download „DRL v2 gespeichert“, ZIP „Gespeichert: <Datei>“, CSV und Skript
  „Download gestartet“, SVG „SVG gespeichert“, „Alle zurücksetzen“ → „n Einstellungen zurückgesetzt · Rückgängig“
  (8 s oder bis zur nächsten Änderung; `replaceParams`).
- **Prüfung am Feld** (`state/paramChecks.ts`, Artboard „Gesperrt und ungültig“): nur physikalisch Unmögliches
  (Schichthöhe, Strangbreite, Geschwindigkeiten, Abtastung ≤ 0; Schalen < 1; Modul niedriger als eine Schicht;
  leerer Werkzeugname). Pumpenspannung 0 V bleibt erlaubt (Trockenlauf). Meldung unter der Zeile („0 mm geht nicht.
  Einen Wert über 0 mm eingeben.“), Feld rot mit `aria-invalid` und `aria-errormessage` (Mantine überschreibt
  `aria-describedby`), „Zerlegen & prüfen“ gesperrt mit Grund. Alles Weitere entscheidet der Kern.
- Kleinigkeiten: Schichtvorschau-Pfeile ‹ › als SVG-Chevrons (in 1a übersehen); die Statuszeile von „Zerlegen &
  prüfen“ nennt eine fehlgeschlagene Rechnung, der Fehler steht oben im Inhalt statt unter den Einstellungen.
- Tests: neu `timing.test.tsx`, `JobFeedback.test.tsx`, `common.test.tsx`, `StartScreen.test.tsx`,
  `state/jobOutcome.test.ts`, `state/staleDiff.test.ts`, `state/paramChecks.test.ts`; erweitert `store.test.ts`
  (Startprüfung, Zurücknehmen, Rückgängig, Ladename), `stepper.test.ts`, `stepSummary.test.ts`,
  `ParamsPanel.test.tsx`. `PatternBuilder.test.tsx` wartet auf die Kopfzeile (die App erscheint nach der
  Startprüfung, im Fake einen Takt später). Keine e2e-Spec geändert.
- Prüfung lokal: web lint, typecheck grün; vitest 35 Dateien/247 Tests grün. e2e shell, params, player, scene,
  start, muster, muster-ablauf, muster-fuellung (13) grün gegen Fake bzw. echte API. Einmal schlug muster-ablauf
  „Gespeichertes Muster … an die echte API“ fehl (Job `failed` statt `cancelled`), danach 8/8 mit
  `--repeat-each 2`; Ursache im Kern, siehe Offen. Sichtprüfung 1440 × 900 hell und dunkel, dazu 1280 × 800:
  Startbildschirm, „nicht erreichbar“, Modell leer/lädt/Fehler, Pille läuft/fertig/Warnung/Fehler mit Meldungen,
  veraltet in Schritt 2 und 3, ungültiger Wert, Rückgängig, Export-Bestätigungen, Musterwerkstatt rechnet, „Für Lauf
  übernehmen“, Bahn lädt. Dabei behoben: Fehler war nach „Details“ nicht sichtbar, Fehlermeldung doppelt
  („fehlgeschlagen“ in Titel und Text), Symbol mittig statt oben, „Muster „Kein Muster“ übernommen“, gedämpfte
  Werte kaum von Schwarz zu unterscheiden, rote Pille kürzte bei 1280 px die Schrittnamen.
- Offen: G6 im nächsten Cloud-verify (lokal fehlen `runs/verify/S1`, `S3`; gelesen: alle dort genutzten Testids
  unverändert an ihren Elementen, keine neue Testid passt auf `download-*-v2` oder `view-*-v3`, die Startprüfung
  liegt vor dem ersten Klick). Kern-Rennen in `core/src/roboprint/api_jobs.py`: `cancel()` beendet den Prozess und
  wartet bis 5 s; fragt die Oberfläche (alle 400 ms) in dieser Zeit `state()` ab, sieht diese den toten Prozess bei
  „running“ und schreibt „failed (Exit-Code -15)“, was nach „cancelled“ landen kann
  (`runs/jobs/f20f2bb38e57/status.json`); nicht Teil dieses Pakets. Fortschrittskarte „Rechnet“ und Ergebnis ziehen
  in einem späteren Paket in die Hauptfläche; die Meldungen stehen unten rechts der Hauptfläche und können dann den
  Rand des Wiedergabe-Docks kurz überdecken. Lokal laufen API (127.0.0.1:8765) und Vite ([::1]:5173) aus
  `scripts/dev.ps1` von 14:26 weiter (nicht angefasst). Einen verwaisten Vite dieser Paketfolge auf
  127.0.0.1:5173 (15:10, Elternprozess weg) habe ich beendet; an ihm hing ein Firefox-Tab. Die App ist weiter
  unter http://localhost:5173 erreichbar (Vite aus dev.ps1). Hinweis: `netstat` meldet hier „ABHÖREN“, ein
  `grep LISTEN` findet nichts; so blieben diese Server bisher unbemerkt.

### 2026-10-21 17:15 Viewer-UX: Schritt 2 Einrichten, Rechnet, Ergebnis (Paket 2)
- Auftrag: Paket 2 des freigegebenen UX-Redesigns, Vorlage die Artboards „Einrichten“, „Rechnet“ und „Ergebnis“.
  Baut auf 1a/1b auf. Keine neue Abhängigkeit, kein Eingriff in `core/`, `spec/`, `verify/`.
- **Drei Zustände der Seitenleiste** (`components/DecomposeStep.tsx`, `decomposeMode`): „Einrichten“ (kein Lauf
  oder „Ändern“ geklickt), „Rechnet“ (Job läuft), „Ergebnis“ (Lauf da). Ob die Einstellungen bei vorhandenem Lauf
  aufgeklappt sind, steht im Store (`settingsOpen`): „Ändern“, „Einstellungen ändern“ am Problem und „Für Lauf
  übernehmen“ in der Werkstatt öffnen sie; ein neuer Lauf, ein anderes Projekt oder ein Direkteinstieg klappen
  sie zu. Mit Lauf führt „Zurück zum Ergebnis“ oben zurück. Wechselt der Zustand, beginnt der Inhalt oben
  (`StepLayout` `scrollKey`; vorher öffnete „Ändern“ die Einstellungen mitten in der Liste).
- **Fuß mit genau einer Hauptaktion:** ohne Lauf „Zerlegen & prüfen“; Ergebnis aktuell → nur „Weiter zur
  Simulation“ (neu prüfen mit gleichen Einstellungen ergäbe dasselbe); veraltet → „Neu prüfen“ gefüllt plus
  „Weiter zur Simulation“; Einrichten mit aktuellem Lauf → „Neu prüfen“ gesperrt mit Grund („Seit dem Lauf ist
  nichts geändert …“), damit sichtbar ist, wo es nach einer Änderung weitergeht; Rechnet → „Rechnet …“ gesperrt
  mit Grund. Behoben beim Sichten: Ein einzelner Knopf mit `flex: 1` fiel in der Spalte des Stacks auf
  Zeilenhöhe zusammen; die Knöpfe stehen jetzt immer in einer Zeile.
- **Einrichten** (`components/DecomposeSettings.tsx`, `PatternChoice.tsx`, `PatternCards.tsx`): Wand als Kachel
  (Name, L × H × D, „Ändern“ → Modell; `decompose-wall`, `decompose-wall-change`). Druckmuster als Bildkarten:
  „Kein Muster“ und alle Muster des Katalogs (Infill, Außenhaut, ganze Wand), jede mit einer kleinen Vorschau vom
  Kern (`POST /api/patterns/preview`, Standardregler, 600 × 200 mm, Schicht 0; „Kein Muster“ zeigt das
  Basismuster „schalen“). Die Vorschauen holt der Musterstore einmal je Muster (`thumbs`, `loadThumbs`). Zwei
  Reihen sind sichtbar, die gewählte Karte immer, der Rest hinter „Alle n Muster zeigen“ (`patternCards`,
  `visibleCards` in `state/patternChoice.ts`). Die Auswahlliste bleibt als „Alle Muster und gespeicherten
  Vorlagen“ (`pattern-choice-select`, unverändert für die e2e-Specs), dazu die Schichtfolge. „In der Werkstatt
  anpassen“ öffnet die Werkstatt auf dem hier gewählten Muster bzw. der Vorlage (ihre Regler bleiben, wenn sie es
  schon zeigt). Druckeinstellungen mit „n geändert“ und „Alle zurücksetzen · Rückgängig“ aus 1b unverändert.
- **Rechnet** (`components/JobProgressCard.tsx`, Hauptfläche): Karte mittig über der gedämpften 3D-Ansicht (erst
  nach 0,3 s, z-Index über den 3D-Beschriftungen): „Wand X wird zerlegt und geprüft“, Prozent groß, Balken,
  „läuft seit … · noch etwa …“ bzw. „Restzeit wird geschätzt …“, Stufenliste (erledigt mit Haken und Dauer, aktiv
  mit Kreisel und Stand „Modul 3 von 12“, wartend), Modulraster „Module, live“ aus „Teil i/n“, „Rechnung
  abbrechen“ mit Rückfrage („Weiterrechnen“ / „Ja, abbrechen“, danach „Wird abgebrochen …“). Seitenleiste:
  Einstellungen gesperrt mit Hinweis und „Dieser Lauf“ (Wand, Muster, Abweichungen vom Standard, Modulhöhe,
  Dialekt). `job-progress`, `job-cancel`, `job-stage`, `job-percent` und `job-message` sitzen in der Karte.
- **Zeitachse rein und getestet** (`state/jobTiming.ts`): Der Store schreibt bei jeder Abfrage die Stufe mit
  Zeitstempel mit (`job.timeline`; die Uhr ist für Tests austauschbar: `StoreOptions.now`). Stufen in der
  Reihenfolge des Kerns (`load`, `decompose`, `plan`, `export`; Unbekanntes hinten). Eine nie gemeldete Stufe vor
  der laufenden gilt als erledigt ohne Dauer (IFC plant schon beim Zerlegen, `plan` kommt dort nicht). Die
  Restzeit erscheint erst nach ≥ 5 % Fortschritt und ≥ 3 s seit dem Anker (erster Messpunkt nach der
  Vorbereitung), gerechnet aus der Geschwindigkeit seit dem Anker und grob gerundet („35 s“, „4 min“).
  Kernmeldungen in Nutzersprache („Teil 3/12“ → „Modul 3 von 12“, „H*-Suche“ → „größte machbare Modulhöhe wird
  gesucht“). Die Fake-API meldet jetzt die Stufen des Kerns mit „Teil i/n“ statt eigener deutscher Stufennamen.
- **Ergebnis** (`components/RunResult.tsx`, `ModuleGroups.tsx`, `state/runResult.ts`): Ergebniskarte mit
  Statusbalken je Kategorie (machbar, machbar mit Warnung, Kollision, unerreichbar grau schraffiert, sonst nicht
  machbar; unerreichbar zählt nie als Kollision oder frei) und Kennzahlen (`RunStats`: Module · Geometrien,
  Druckzeit, kleinster Abstand mit echtem Minus und rot unter 0, höchstes Modul · Grenze); veraltet mit
  Kennzeichen. Je nicht machbarer Geometrie ein Hinweis (`part-cause-<id>`): „P12 und 3 gleiche sind nicht
  machbar. Werkzeug ↔ Druckstand zu nah (−3,5 mm), erstmals bei 1:16,5 min. Dazu 0,5 % der Bahn
  unerreichbar.“ Dazu „In der Simulation ansehen“ (`inspectPart`: Modul wählen, pausiert auf den Zeitpunkt der
  Ursache, Simulation öffnen), „Einstellungen ändern“ und der Rohtext unter „Details anzeigen“; höchstens drei
  Hinweise, der Rest steht in der Liste. „Module nach Geometrie“ (`part-list`): je Gruppe eine aufklappbare Zeile
  (Statussymbol, „P01 und 17 gleiche“, `part-status-<id>` mit genau dem Statustext, `part-dmin-<id>`,
  Schichten); aufgeklappt ist die Gruppe des gezeigten Moduls mit Bahnpunkten, Musterkennzahlen,
  Schichtvorschau, „Abspielen“ und den Modulen der Gruppe. „Einstellungen dieses Laufs“ steht in einer Zeile aus
  der Laufbasis („Sinuswelle · wechselnd · 1 Einstellung geändert“) mit „Ändern“.
- **Wandansicht als Übersicht** (`components/ModuleMinimap.tsx`, optionaler Punkt 4): oben rechts über der
  3D-Ansicht in Schritt 2 mit Lauf (nicht während der Rechnung). `ModuleRaster` kompakt, nach Kategorie gefärbt,
  Zellen per Klick und Tastatur wählbar (`role="button"`, Enter/Leertaste). `module-raster` und `module-cell-*`
  sitzen dort (G6 prüft sie). Die Kontaktbeschriftung der Simulation bekommt wie die Wandbeschriftung
  `zIndexRange [5, 0]`, sonst lag sie über den Karten der App.
- Tests: neu `state/jobTiming.test.ts`, `state/runResult.test.ts`, `components/DecomposeStep.test.tsx` (drei
  Zustände, Abbrechen mit Rückfrage, Sprung zur kritischen Stelle, veraltet, Weg in die Werkstatt); erweitert
  `store.test.ts` (Zeitachse, `settingsOpen`, `inspectPart`) und `patternChoice.test.ts` (Karten). Angepasst,
  weil sich der Aufbau geändert hat: `App.test.tsx` (aktuelles Ergebnis ohne „Neu prüfen“, „Ändern“ und zurück),
  `PatternRun.test.tsx` (mit Lauf erst „Ändern“), e2e `shell.spec.ts` (mit Ergebnis erst „Ändern“, dann die
  Gruppe Geschwindigkeit öffnen) und `muster-ablauf.spec.ts` (Abbrechen fragt nach: `job-cancel-confirm`). Keine
  Zusicherung abgeschwächt; `g6.spec.ts` unverändert.
- Prüfung lokal: web lint und typecheck grün; vitest 38 Dateien/277 Tests grün (172 act-Warnungen statt 128: die
  neue App-Testdatei und die Vorschauen der Musterkarten, gleiche asynchrone Art wie bisher). e2e shell, params,
  player, scene, start, muster, muster-ablauf, muster-fuellung (13) grün gegen Fake bzw. die echte API. G6 lief
  lokal grün mit `G6_RUN_S1=local/S1 G6_RUN_S3=local/S3` (Spec unverändert; die g6-Screenshots habe ich danach
  auf den Stand vor dem Lauf zurückgesetzt). Sichtprüfung 1440 × 900 hell und dunkel, dazu 1280 × 800:
  Einrichten (echter Katalog, alle Karten, geänderte Einstellung), Rechnet (echter Job S1, Rückfrage,
  abgebrochen), Ergebnis aktuell, mit Problem und veraltet, „Ändern“, Sprung in die Simulation (steht bei 1:16,5
  auf der Kollision). Kein horizontaler Überlauf. Behoben beim Sichten: zusammengefallener Fußknopf, Scrollstand
  nach „Ändern“, 3D-Beschriftung über der Karte, Wandmaße doppelt und umbrochen in der Wandkachel, umbrochene
  Knöpfe im Problemhinweis, „seit 1,3 s“ neben „läuft seit 1 s“.
- Offen: G6 im nächsten Cloud-verify mit `verify/S1` und `verify/S3` bestätigen (lokal grün mit `local/S1`,
  `local/S3`). Bei einem einzelnen Modul (S1) bleibt die Restzeit bis zum Ende „wird geschätzt“: Der Kern meldet
  in `plan` erst nach dem Modul Fortschritt; für eine Schätzung bräuchte es Fortschritt innerhalb eines Moduls
  (Kern, nicht Teil dieses Pakets). Beim Fixture `run_demo` liegt das Modul in der Wandansicht halb außerhalb der
  Wand (Lage im Fixture, schon vorher so). „Fertig vor 2 min“ aus dem Artboard fehlt, weil der Lauf im Store keine
  Endzeit trägt. Die Szenenlegende steht weiter oben links; das Simulationspaket kann sie ins Dock ziehen. Lokal
  laufen API (127.0.0.1:8765) und Vite ([::1]:5173) aus `scripts/dev.ps1` von 14:26 weiter (nicht angefasst).
  Mein Vite auf 127.0.0.1:5173 ist beendet, die vier echten Jobs der Sichtprüfung sind abgebrochen.

### 2026-10-21 18:00 Viewer-UX: Simulation mit Wiedergabe-Dock (Paket 3)
- Auftrag: Paket 3 des freigegebenen UX-Redesigns, Vorlage das Artboard „Simulation“. Baut auf 1a/1b/2 auf. Keine
  neue Abhängigkeit, kein Eingriff in `core/`, `spec/`, `verify/`.
- **Wiedergabe-Dock** (`player/PlayerPanel.tsx`, in `App.tsx` als `PlaybackDock`): nur in Schritt 3 mit Lauf, unter
  der 3D-Ansicht über die volle Breite der Hauptfläche (Innenabstand links, rechts und unten aufgehoben, eigener leicht
  getönter Grund `--app-dock-bg`: hell Grau 0, dunkel Dunkel 8). Die Szene behält `flex: 1` und bleibt an derselben
  Stelle im Baum, wird beim Schrittwechsel also nicht neu aufgebaut; die Überlagerungen (Legende, Wandansicht,
  „Rechnet“, „Bahn lädt“) sitzen jetzt im Szenenkasten und nie über dem Dock. Zeile 1: Zum Anfang, ein runder
  Abspielknopf für beide Zustände (`player-play`/`player-pause` wechseln am selben Element, der Fokus bleibt), Zum
  Ende, Zeit „1:16,5 / 1:57,9 min“, Tempo, rechts der Befund zum Zeitpunkt (`dock-status`, „Kollision · −3,5 mm“)
  und „Schicht 4 von 4“ (`dock-layer`, Schichtzahl aus `part.json`). Darunter die Zeitleiste
  (`player/Timeline.tsx`) als Gitter: Spalte 1 die Spurnamen, Spalte 2 Regler „Zeit“, Kollisionsmarken, Bewegung,
  Status, Schicht; der Cursor ist ein eigenes Gitterfeld über den drei Spuren, ein Klick in eine Spur setzt die Uhr.
  Die Marken (`timeline-collision-<k>`) stehen am kritischsten Sample je Kollisionsbereich; ein Klick pausiert dort
  wie ein Listeneintrag (`selectCollision`: Glied hervorgehoben, Hindernis sichtbar, Kamera). Die Markenzeile steht
  immer („keine“), damit das Dock beim Modulwechsel nicht springt. Legende (`player/DockLegend.tsx`): Bewegungsarten
  und Status frei/Warnung/Kollision/unerreichbar aus dem Theme („frei“ ist die leere Spur); in der Spalte der
  Spurnamen der Knopf „Tasten“ mit der Tastenhilfe, so passt die Legende bei 1280 px in eine Zeile.
- **Tastatur** (`player/keys.ts` rein, `usePlayerKeys` in `player/usePlayer.ts`): Leertaste spielt/pausiert, ← →
  ein Bahnpunkt, Umschalt + ← → eine Schicht (vor: Beginn des nächsten Schichtstands; zurück: Beginn des laufenden,
  steht `t` schon dort, des vorigen), Pos1/Ende. Schritte pausieren. Eingabefelder, Auswahllisten und Regler
  behalten alle Tasten; ein Knopf nur Leertaste und Eingabe, die Pfeile gehen an die Wiedergabe (sonst wirkten sie
  nach einem Klick auf „Abspielen“ nicht, weil der Knopf den Fokus hält). Nur aktiv, solange das Dock steht.
- **Ohne Bahn** zeigt das Dock Platzhalter in voller Höhe (gesperrter Transport, Skelett-Spuren, Hinweis „Bahn …
  wird geladen …“ erst nach 0,3 s bzw. „Erst rechts ein Modul wählen …“); groß meldet weiter die Szene. Vorher
  schrumpfte die Leiste beim Modulwechsel und die 3D-Ansicht sprang. Ein Ladefehler zeigt `player-error` mit
  „Erneut versuchen“.
- **Meldungen über dem Dock:** Das Dock schreibt seine Höhe nach `--app-dock-height` (ResizeObserver, beim Verlassen
  entfernt); die Meldungen unten rechts stehen um diese Höhe höher (offener Punkt aus 1b). `top: auto` gilt für alle
  Positionen; genutzt wird nur unten rechts, die übrigen Behälter bleiben leer und ohne Höhe.
- **Seitenleiste** (`components/SimulationStep.tsx` über `StepLayout`, Fuß „Weiter zum Export“): Modul-Chips
  (`components/ModuleChips.tsx`) je Geometrie mit Statusmarke (`CategoryMark` aus `ModuleGroups.tsx`, jetzt mit
  Größe) und „×n“, `aria-pressed`; die Kopien nur der gewählten Gruppe unter „Details anzeigen“ (`GroupMembers`
  unverändert), darunter „Gezeigt: …“. Dann „Bei 1:16,5 min“ (`player/PlayerReadout.tsx`: Status, Abstand mit
  echtem Minus und Paar, „3 fertig, 4 läuft“ bzw. „alle 40 fertig“, Ring, Armstellung, Bahnpunkt) und die Befunde
  (`player/CollisionList.tsx`): „Kollisionen (n)“ wie bisher je Bereich, neu „Unter dem Sollabstand (n)“ je
  Ursache (Glied ↔ Hindernis) zusammengefasst, die häufigste zuerst („Düse ↔ Tisch · Schicht 1–4 · min. 10,8 mm ·
  0:03,5–2:28,4 min · 6 Bereiche“), und „Unerreichbar (n)“ mit Anteil der Bahn („0,5 % der Bahn hat keine gültige
  Armstellung. Unerreichbar zählt weder als Kollision noch als frei.“). Beide nur, wenn es welche gibt. Ein Klick
  springt hin und pausiert; bei Warnung und unerreichbar ohne rote Hervorhebung (neue Store-Aktion
  `inspectAt(t, focus)`; es gilt die Abstandsfarbe des Samples), mit Kamera auf Zeugenpunkte bzw. Soll-TCP. Je Liste
  fünf Einträge, der Rest hinter „Alle n zeigen“; der Eintrag zur aktuellen Zeit ist hervorgehoben. Die alte Zeile
  `status-digest` und der lange Einleitungssatz entfallen (Statuszeile und Legende sagen dasselbe).
- Rein und getestet: `player/findings.ts` (`warnGroups`, `unreachableRanges`, `layerSpan`, `layerReadout`,
  `layerOf`, `statusText`, `percent`) und `player/keys.ts`; `clock.ts` teilt die Suche nach dem kritischsten Sample
  (`criticalSample`) zwischen Kollisionen und Warnungen. `labels.mm` (echtes Minus) ersetzt die Formatierung in
  `runResult.distanceText`; die 3D-Beschriftung des Abstands zeigt jetzt auch „−3,5 mm“ statt „-3,5 mm“.
- Testids: unverändert an ihren Elementen `player-play`/`player-pause`/`player-speed`/`player-start`/`player-end`/
  `player-time`/`player-scrubber`, `player-panel` (jetzt das Dock, `data-ready`), `timeline*`, `player-readout`
  (`data-status`, `data-index`), `player-status`, `player-distance`, `player-layer`, `collision-title`,
  `collision-item-<k>` (`data-link`, `data-t`), `sim-part-<id>` (`data-selected`), `sim-group-*`, `sim-selected`,
  `sim-group-note`, `direct-run`, `to-export`; `sim-part-select` ist jetzt die Chip-Gruppe. Neu: `dock-status`,
  `dock-layer`, `timeline-markers`, `timeline-collision-<k>`, `timeline-skeleton`, `timeline-legend-status-<s>`,
  `player-keys`, `player-waiting`, `sim-now`, `warn-list`/`warn-title`/`warn-item-<k>`,
  `unreachable-list`/`unreachable-title`/`unreachable-item-<k>`/`unreachable-share`. Entfallen: `status-digest`.
- Entscheidungen: Die Zeit bleibt „m:ss,s min“ wie in Ergebnis, Kollisionsliste und Artboard, nicht „t = 182,4 s“
  (24 min Druckzeit lesen sich in Minuten besser, und alle Stellen der App nennen dieselbe Form). Die
  Musterlegende (`SceneLegend`) bleibt oben links in der 3D-Ansicht: Sie erklärt Farben der Szene, nicht der Spuren,
  und gilt auch in Schritt 2. Kollisionsmarken nur für Kollisionen, nicht für Warnungen (bei großen Läufen wären es
  Dutzende; die Statusspur zeigt sie als Bereiche, die Liste springt hin). „Düse folgen“ und „Kamera
  zurücksetzen“ aus dem Artboard gehören nicht zu diesem Paket (siehe Offen).
- Tests: neu `player/findings.test.ts`, `player/keys.test.ts`, `player/PlayerPanel.test.tsx` (Anzeige, Marke
  pausiert, Tastatur samt Fokus auf Knopf und Eingabefeld, Höhenvariable, Platzhalter und Fehler); umgebaut
  `components/SimulationStep.test.tsx` (Chips, Kopien nur der gewählten Gruppe, „Gezeigt:“, neue Befundlisten mit
  Sprung und Pause); erweitert `state/playback.test.ts` (`inspectAt`), `App.test.tsx` (Dock in der Hauptfläche,
  nur in Schritt 3), `theme.test.ts` (Dock-Grund: Text und „dimmed“ ≥ 4,5 : 1). Keine e2e-Spec geändert.
- Prüfung lokal: web lint und typecheck grün; vitest 41 Dateien/294 Tests grün (die neuen Testdateien ohne
  act-Warnung). e2e shell, params, player, scene, start, muster, muster-ablauf, muster-fuellung (13) grün gegen
  Fake bzw. die echte API (dev.ps1, 8765). G6 (`g6.spec.ts` unverändert) lokal 3/3 grün mit
  `G6_RUN_S1=local/S1 G6_RUN_S3=local/S3`; die g6-Screenshots habe ich danach auf den Stand vor dem Lauf
  zurückgesetzt. Sichtprüfung 1440 × 900 hell und dunkel, dazu 1280 × 800: Direkteinstieg run_demo, Kollision,
  Warnung und unerreichbar angeklickt, Tastatur, Abspielen über den Ablauf (?fake=ok), veraltet, echte Läufe
  local/S3 (61.350 Bahnpunkte, Kollision über die ganze Bahn) und local/S1 (Warnung Düse ↔ Tisch), zwölf Module in
  zwei Geometrien (local/giebel_spot_h1000) samt Kopien, Bahn lädt, Tastenhilfe, Meldung über dem Dock, dazu Modell
  und Ergebnis in Schritt 2 (unverändert). Kein horizontaler Überlauf; gemessene Kontraste im Dock ≥ 5,3 : 1 (hell)
  bzw. ≥ 6,0 : 1 (dunkel). Behoben beim Sichten: Dock schrumpfte beim Laden (jetzt Platzhalter), die Markenzeile
  ließ das Dock springen, „Tasten“ brach bei 1280 px in eine zweite Zeile, Tastenhilfe stand rechtsbündig.
- Offen: G6 im nächsten Cloud-verify mit `verify/S1` und `verify/S3` bestätigen (lokal grün mit `local/*`).
  „Düse folgen“ und „Kamera zurücksetzen“ aus dem Artboard fehlen (nach einem Sprung bleibt die Kamera nah an der
  Stelle; zurück nur per Maus). Nach einem neuen Lauf baut die Szene den Roboter neu auf; mit Software-WebGL
  erscheint er dabei einige Sekunden stückweise (schon vorher so, nicht Teil dieses Pakets). Noch offen aus
  früheren Paketen: Export (Dialekt im Schritt, Modultabelle, Checkliste), Werkstatt-Vorgabe „aus Wand
  übernehmen“, „Für Lauf übernehmen“ im festen Fuß, Kern-Rennen beim Abbrechen in `api_jobs.py`. Lokal laufen API
  (127.0.0.1:8765) und Vite ([::1]:5173) aus `scripts/dev.ps1` weiter (nicht angefasst); mein Vite auf
  127.0.0.1:5173 ist beendet.

### 2026-10-21 18:40 Viewer-UX: Export mit Dialekt, Tabelle und ZIP (Paket 4)

- **Dialekt im Export, ohne „veraltet“:** Der Kern schreibt jedes Modul in beiden Dialekten
  (`program.v2.drl`, `program.v3.drl`, `drl.DIALECTS`); `params.dialect` liest er nicht. Deshalb ist der Dialekt
  jetzt eine reine Exportwahl: `ParamDef.exportOnly` (nur `dialect`), `RUN_PARAMS` (alle übrigen), `runValues`
  und `keepExportChoice` in `state/params.ts`. Der Fingerabdruck des Laufs (`stepper.basisKey`), „Was hat sich
  geändert?“ (`staleDiff`), die Einstellungszeile und „Geändert“ des Laufs (`runResult`), „Alle zurücksetzen“ und
  „Änderungen zurücknehmen“ lassen ihn aus. Es bleibt **eine** Quelle (`params.dialect`, Standard v2 nach SPEC §10);
  gewählt wird sie nur noch im Export (SegmentedControl „v2 · Firmware 2.x“ / „v3 · Firmware 3.x“,
  `export-dialect`). In den Druckeinstellungen von Schritt 2 steht er nicht mehr; die Gruppe heißt jetzt
  „Steuerung“ (nur Werkzeugname, unter „Alle“), die Zeile „Dialekt“ in „Dieser Lauf“ entfällt, ebenso der alte
  Hinweis, der zurück in Schritt 2 schickte. Die Variante „eigener Export-Zustand, aus `params.dialect`
  übernommen“ hätte zwei Quellen ergeben, und ein Wechsel in Schritt 2 hätte weiter grundlos „veraltet“ gesetzt.
  `params.ts` behält `dialect` in `PARAMS` und `STRING_DEFAULTS` (der Kern-Test liest die Datei; Jobs schicken den
  Wert weiter mit, er schadet nicht).
- **Seitenleiste** (`components/ExportStep.tsx`, Fuß `ExportAll`): Steuerung, „Programme je Modul“
  (`components/ExportTable.tsx`, Mantine-Table: Modul mit Statusbadge darunter, Druckzeit, Vorschau, Herunterladen
  im gewählten Dialekt), „Punkte für Grasshopper“ als eigener Kasten (`PointsExport`, Knopf „CSV, alle Module“
  bzw. „CSV, P01“), „Vor dem ersten Druck“ und „Annahmen in diesem Lauf“ (`components/ExportChecklist.tsx`).
  Nicht machbare Module: Herunterladen gesperrt, darunter eine Zeile „Nicht drucken: Glied 3 ↔ Tisch zu nah
  (−207,3 mm), erstmals bei 0:02,7 min.“ mit „In der Simulation ansehen“ (springt pausiert zur Ursache); die
  Vorschau bleibt möglich. Lange IDs (house_right_front_r0_c0) brechen an Unterstrichen. Über zehn Module zeigt
  die Tabelle acht plus alle gesperrten und das gewählte, den Rest hinter „alle n zeigen“. Ist der Lauf veraltet,
  sagt der Hinweis unter dem ZIP-Knopf, dass die Programme zum Stand des letzten Laufs gehören.
- **DRL-Vorschau in der Hauptfläche** (`components/DrlPanel.tsx`, in `App.tsx` über die Szene gelegt, die Szene
  bleibt geladen): „Vorschau P01 · Dialekt v2“, Dateiname, Kopfkommentar-, Zeilen- und Größenangabe, Dialektwahl
  (dieselbe Quelle), „Kopieren“ mit „Kopiert“, „Herunterladen“ mit „Gespeichert“. Text mit Zeilennummern in
  eigenem Scrollkasten (Nummern bleiben beim waagerechten Scrollen stehen), Kopfkommentar gedämpft; ein Programm
  mit 14.335 Zeilen und 1,9 MB sind zwei Textknoten, kein DOM je Zeile. Beim Wechsel bleibt der alte Text gedämpft
  stehen, die Ladeanzeige kommt erst nach 0,3 s, ein Ladefehler zeigt „Erneut versuchen“ (`drl-error`). Nicht
  machbar: roter Hinweis über dem Text, Herunterladen gesperrt.
- **ZIP:** `state/zip.ts` (aus 1a: STORE, CRC-32, UTF-8-Namen, lokale Köpfe, Zentralverzeichnis, Endsatz) bekam
  einen Test, der die lokalen Köpfe der Reihe nach liest und Offsets, Größen, CRC und Inhalt gegen Zentralverzeichnis
  und Endsatz prüft (Binärdaten, 190 KB Text, leere Datei). Namen jetzt `<Szenario>_<Modul>.<Dialekt>.drl` in
  `<Szenario>_<Dialekt>.zip` (`state/exportPlan.ts`, Pfade bereinigt: `verify/S1` → `verify_S1`). Nur machbare
  Module. Während des Packens „ZIP wird gepackt … 4/12“ mit Balken und „Abbrechen“ (ab 0,3 s), danach die Meldung
  „ZIP gespeichert“ (Erfolg, 5 s). Ein echtes ZIP aus local/giebel_spot_h1000 (12 × 1,9 MB) besteht
  `zipfile.testzip()` und enthält die Programme byte-gleich.
- **Vor dem ersten Druck** (Haken für die Sitzung im Store, `exportChecks`; sie sperren nichts): Trockenlauf ohne
  Material mit 10–20 %, Firmware passt zum Dialekt (Haken je Dialekt), Werkzeug „FGC_30GUT“ angelegt (Position
  (134, 0, 73) mm, 90° um Flansch-Y), Annahmen im Programmkopf bestätigt (Zahl der „(A)“-Werte), Arbeitsbereich
  frei und Not-Halt griffbereit. Quellen: Kopf jedes DRL-Programms und SPEC §13. `export-dry-run-note` sitzt auf
  dem Trockenlauf-Punkt.
- Store: `state/exportSlice.ts` (`exportPart`, `exportChecks`, `loadDrl` mit Zwischenspeicher der letzten acht
  Programme; Fehler werden nicht gemerkt). Rein und getestet: `state/exportPlan.ts` (Dialekt, Dateinamen,
  `programRows` mit Grund in Klartext, `previewPart`, `visibleRows`, `drlInfo`, `splitHeader`, `formatSize`,
  `preflightItems`, `countAssumptions`). Neue Icons `EyeIcon`, `FileCodeIcon`; `CopyButton` mit Größe und Variante.
- Testids: `export-part-<id>` (Zeile, `data-selected`, `data-printable`), `export-warning-<id>`, `export-parts`,
  `export-error`, `export-dry-run-note`, `export-assumptions`, `export-all*`, `drl-preview`, `drl-copy`,
  `drl-header-count` bleiben (Vorschau, Kopieren und Kopfzahl jetzt in der Hauptfläche). `download-<id>-<d>` ist
  der Knopf der Zeile im gewählten Dialekt. `view-<id>-<d>` sind jetzt die Segmente der Dialektwahl im Kopf der
  Vorschau (sie zeigen das Modul in diesem Dialekt; G6 und shell klicken `view-…-v3` und sehen die v3-Vorschau).
  Neu: `export-dialect`, `preview-<id>`, `export-status-<id>`, `export-inspect-<id>`, `export-parts-more`,
  `drl-panel` (`data-part`, `data-dialect`, `data-ready`), `drl-title`, `drl-meta`, `drl-dialect`,
  `drl-download`, `drl-scroll`, `drl-loading`, `drl-blocked`, `drl-error`, `export-all-progress`,
  `export-all-cancel`, `toast-zip`, `export-checklist`, `export-checklist-count`, `export-check-<id>`. Keine
  e2e-Spec geändert.
- Tests: neu `state/exportPlan.test.ts`, `components/ExportStep.test.tsx` (Dialekt ohne „veraltet“, beide
  Dialektwahlen, Einzel- und Vorschau-Download, nicht machbar, Ladefehler mit Erneut, Kopieren, ZIP-Inhalt aus dem
  Blob zurückgelesen samt Meldung, Haken je Sitzung und Dialekt). Erweitert: `zip.test.ts`, `params.test.ts`,
  `stepper.test.ts`, `staleDiff.test.ts`, `store.test.ts` (Zurücksetzen und Zurücknehmen behalten den Dialekt,
  Zwischenspeicher), `App.test.tsx` (Vorschau in der Hauptfläche, Tabelle in der Seitenleiste). Angepasst wegen
  des Umbaus: `ParamsPanel.test.tsx` und `params.test.ts` (Dialekt nicht mehr im Panel, Gruppe „Steuerung“ nur
  unter „Alle“).
- Prüfung lokal: web lint und typecheck grün; vitest 43 Dateien/318 Tests grün (die neuen Testdateien ohne
  act-Warnung). e2e shell, params, player, scene, start, muster, muster-ablauf, muster-fuellung (13) grün, Fake
  gegen meinen Vite (127.0.0.1:5173), echte API über dev.ps1 (8765). G6 (`g6.spec.ts` unverändert) lokal 3/3 grün
  mit `G6_RUN_S1=local/S1 G6_RUN_S3=local/S3`; die g6-Screenshots danach zurückgesetzt, nur `4-export.png` (shell)
  ist neu. Sichtprüfung 1440 × 900 hell und dunkel, dazu 1280 × 800: ?fake=1 (nicht machbar), ?fake=ok (v3
  gewählt, Haken, Kopieren, ZIP mit Meldung), veraltet, local/giebel_spot_h1000 (12 Module, alle zeigen,
  ZIP-Fortschritt mit gedrosselten Antworten), local/S3 (Kollision, waagerecht gescrollt). Kein horizontaler
  Überlauf. Behoben beim Sichten: Der Kopf der Vorschau brach die Knöpfe unter den Titel (jetzt Knöpfe in der
  Titelzeile, Angaben darunter); lange Modul-IDs brachen mitten im Wort, und „machbar mit Warnung“ wurde
  abgeschnitten (Status jetzt unter der ID).
- Offen: G6 im nächsten Cloud-verify mit `verify/S1` und `verify/S3` bestätigen (lokal grün mit `local/*`).
  „Kopieren“ meldet im kopflosen Browser „Kopieren nicht möglich“ (keine Zwischenablage-Berechtigung); im echten
  Browser auf localhost geht es. `dialect` im Job ist für den Kern bedeutungslos (er schreibt immer beide
  Programme) und könnte dort entfallen; nicht Teil dieses Pakets. Noch offen aus früheren Paketen:
  Werkstatt-Vorgabe „aus Wand übernehmen“, „Für Lauf übernehmen“ im festen Fuß, „Düse folgen“ und „Kamera
  zurücksetzen“, Kern-Rennen beim Abbrechen in `api_jobs.py`. Lokal laufen API (127.0.0.1:8765) und Vite
  ([::1]:5173) aus `scripts/dev.ps1` weiter (nicht angefasst); mein Vite auf 127.0.0.1:5173 ist beendet.

### 2026-10-21 19:50 Viewer-UX: Nachbesserung nach Review

Alle mittleren Befunde und alle niedrigen aus dem Review der Pakete 1a–4 sind behoben; keiner wurde verworfen.

- **Abbrechen gescheitert (mittel):** Der Fehler landete in `job.error`. Damit blieb die Karte bei „Wird
  abgebrochen …“ hängen, und nach einem guten Ergebnis stand „fehlgeschlagen“ im Schritt. Jetzt hat der Job eigene
  Felder (`cancelling`, `cancelError`, `cancelErrorDetail`). `cancelJob()` liefert `false`, wenn die Anfrage
  scheitert. Die Karte zeigt dann den Fehler mit „Erneut abbrechen“ (`job-cancel-error`) und wieder den Knopf
  (fokussiert). Abseits von Schritt 2 erscheint stattdessen die Meldung `toast-cancel`. Endet der Job, werden die
  Felder geleert. `job.error` meint nur noch die Rechnung selbst.
- **Eine Vorbedingung für jedes „Neu prüfen“ (mittel):** `startBlock(state)` in `store.ts` nennt Grund und Weg:
  laufende Rechnung, gesperrter Schritt, fehlende Wand, physikalisch ungültige Einstellung (`paramProblems`). Diese
  eine Quelle gilt für den Fuß von Schritt 2, das Veraltet-Banner (`stale-recheck` gesperrt, Grund mit „Zu Zerlegen
  & prüfen“, das die Einstellungen aufklappt), „Erneut starten“ in der Fehlermeldung (startet nicht, sondern führt
  zu den Einstellungen) und `startJob` selbst als Absicherung. Ist das Ergebnis zugeklappt, bietet der Fuß
  „Einstellungen öffnen“ an. `Reason` hat dafür `action` und `onGo`.
- **Ansage für Bildschirmleser (mittel):** `JobNotifier` rendert eine unsichtbare Statuszeile (`job-announcer`,
  role=status). Sie sagt nur Stufenwechsel an („Zerlegen & prüfen: Planen & prüfen.“), keine Prozentschritte. Am
  Ort der Handlung sagt sie auch den Ausgang an („Prüfung fertig: 1 von 1 machbar. …“). Abseits übernimmt das die
  Meldung, die selbst role=alert hat. Deshalb ist `job-pill-region` nicht mehr aria-live; sonst käme die Ansage
  doppelt.
- **Fokus in der Rückfrage (mittel):** neue Komponente `CancelAsk`, gemeinsam für Karte und Pille. Beim Öffnen
  springt der Fokus auf „Weiterrechnen“, die sichere Wahl: Zweimal Enter bricht nichts ab. Escape heißt
  weiterrechnen. Danach geht der Fokus zurück auf „Rechnung abbrechen“.
- **Pille fragt nach (niedrig):** Das X der Kopfzeilen-Pille öffnet dieselbe Rückfrage als Popover (Fokus darin
  gefangen, danach zurück). Testids `job-pill-cancel-ask/-keep/-confirm`. Während des Abbrechens bleibt es
  dasselbe Element mit Kreisel (`aria-disabled`, `data-cancelling`).
- **Verbindung unterbrochen (niedrig):** Eine gescheiterte Abfrage beendete bisher die Verfolgung, und „Erneut
  starten“ legte einen zweiten Job an. Jetzt gilt:
  - Der Job bleibt „läuft“ und wird alle 5 s erneut abgefragt (`job.lost`, `lostRetryMs`).
  - Es erscheint die Meldung „Verbindung zum Rechenkern unterbrochen“ mit „Jetzt versuchen“ (`toast-connection`;
    `retryPoll` weckt die Abfrage, die Meldung bleibt stehen, bis wieder Antwort kommt).
  - Aufgegeben wird erst bei 4xx (Job unbekannt) oder nach 2 min ohne Antwort (`lostGiveUpMs`).
  - Toast-Aktionen können dafür `keep` setzen.
- **Beispielliste (niedrig):** Ein erfolgreiches Wiederholen nimmt die Fehlermeldung der Liste zurück. Andere
  Projektfehler bleiben stehen.
- **Kontrast auf getöntem Grund (niedrig):**
  - Rote Schrift im Hellmodus ist jetzt Rot 9 mit 10 % Schwarz. Als helles Badge auf dem Dock (Grau 0) kam Rot 9
    nur auf 4,48 : 1.
  - Die gewählte Exportzeile hat jetzt einen Balken links und 5 % Primärfarbe als Grund, statt Primär-Hell.
    Darauf erreichten das Badge „Kollision“ nur 4,14 : 1 und der Link nur 4,39 : 1.
  - Neuer Test in `theme.test.ts`: helle Badges aller Tintenfarben und Links auf Grau 0 und auf der gewählten Zeile.
  - Das Kontrast-Audit des Reviews findet in Modell, Schritt 2, Simulation, Export, Veraltet, Pille und Werkstatt
    (hell und dunkel) nur noch das unsichtbare „geändert“ im Punkt der Parameterzeile. Das ist ein Fehlalarm
    (VisuallyHidden).
- **Wandansicht (niedrig):**
  - Zellen mit Tastaturfokus tragen einen gestrichelten Rahmen in Textfarbe (`module-cell-focus`,
    `data-focused`), nur bei `:focus-visible`. Er unterscheidet sich vom durchgezogenen Auswahlrahmen.
  - Die Minikarte zeigt die gewählte ID ganz, in eigener Zeile („Gewählt: …“, `module-minimap-selected`).
    Sie bricht an den Unterstrichen (`BreakableId` in `common.tsx`, auch für die Exporttabelle).
- **Musterwerkstatt (niedrig):**
  - „Für Lauf übernehmen“ steht im festen Fuß der Seitenleiste (`pattern-side-footer`, `UseForRun` exportiert).
  - Die Maße folgen „aus Wand übernehmen“: Beim Öffnen schlägt `App.tsx` die im Ablauf gewählte geeignete Wand
    vor (`wallOutline`, `patternStore.suggestOutline`). Das gilt nur, solange niemand selbst Maße eingegeben oder
    eine Vorlage mit eigenen Maßen geladen hat (`outlineAuto`).
- Tests:
  - neu: Store (Abbrechen ohne `job.error`, Verbindung weg und zurück, 4xx und Frist, `startBlock`, Beispielliste),
    JobFeedback (Pille fragt nach mit Fokus, Ansage am Ort und abseits, Verbindungsmeldung mit „Jetzt versuchen“,
    Erneut starten bei ungültiger Einstellung, Abbrechen gescheitert abseits),
    DecomposeStep (Fokus und Escape in der Rückfrage, Abbrechen gescheitert mit Fehler in der Karte,
    „Einstellungen öffnen“, Fokusrahmen in der Wandansicht), StaleBanner (ungültige Einstellung),
    patternStore (`suggestOutline`), PatternRun (Fuß und Maße aus der Wand), theme.
  - angepasst: Der Pillen-Test klickt jetzt „Ja, abbrechen“, weil die Rückfrage dazugekommen ist.
- Prüfung lokal:
  - web lint, typecheck und vitest (43 Dateien, 334 Tests) grün.
  - e2e shell, params, player, scene (Fake) und start, muster, muster-ablauf, muster-fuellung (echte API über
    dev.ps1, 8765) grün; Vite dafür von Playwright auf 127.0.0.1:5173 gestartet und wieder beendet. Die
    e2e-Screenshots sind neu geschrieben und committet, wie in den Paketen davor.
  - G6 im nächsten Cloud-verify (`g6.spec.ts` unverändert; `runs/verify/S1` und `S3` fehlen lokal).
  - Sichtprüfung 1440 × 900 hell und dunkel: Rückfrage in der Karte per Tastatur, Pille mit Rückfrage auf einem
    anderen Schritt, Wandansicht mit Fokus, ungültige Einstellung im Fuß und im Banner der Simulation,
    Exportzeile, Werkstatt mit Wand (Fuß beim Scrollen fest).
- Offen:
  - Nach einem schnellen Abbruch über die Pille verschwindet die Pille. Der Fokus fällt dann auf den Seitenanfang;
    die Meldung „abgebrochen“ wird angesagt.
  - Die Meldungen gleiten beim Erscheinen kurz über die Seitenleiste herein (Mantine-Übergang „von rechts“), bevor
    sie links davon stehen. Das ist so seit 1b.
  - Das Kern-Rennen beim Abbrechen in `api_jobs.py` bleibt offen (core ist nicht Teil dieses Pakets).
  - Ebenfalls offen: „Düse folgen“ und „Kamera zurücksetzen“.
  - Lokal laufen API (127.0.0.1:8765) und Vite ([::1]:5173) aus `scripts/dev.ps1` weiter, nicht angefasst. Mein
    Vite für die Sichtprüfung ist beendet.

### 2026-10-26 Musterwerkstatt: Vorgabe ist ein Modul, nicht die ganze Wand

Rückmeldung: Die Werkstatt schlug seit der Nachbesserung beim Öffnen die ganze Wand als Länge vor (z. B. 5 m). Das
Muster gilt aber je Modul. Jetzt gilt wieder: erst zerlegen, dann schlägt die Werkstatt ein Modul vor.

- `moduleOutline(run, partId)` in `state/patterns.ts`: das gewählte Modul (über den Repräsentanten seiner Gruppe),
  sonst das der größten Gruppe gleicher Geometrie. Ohne Lauf keine Vorgabe; die Maße bleiben dann beim Standard.
- `App.tsx` ruft es beim Öffnen der Werkstatt und nach jedem neuen Lauf auf. Es wirkt nur, solange niemand selbst
  Maße eingegeben hat (`outlineAuto`, unverändert). Wände stehen weiter zur Wahl unter „Vorgabe“.
- Tests: Unit-Test für `moduleOutline`; `PatternRun.test.tsx` prüft „vor dem Zerlegen frei, danach Modul P01“.
- Prüfung lokal: web lint, typecheck, vitest (43 Dateien, 335 Tests) grün. e2e nicht gelaufen (kein dev-API-Server
  gestartet); kein e2e-Test prüft die Vorgabe, Screenshots der Werkstatt mit gewählter Wand können abweichen.
