import { Alert, Badge, Box, Group, Loader, Paper, Progress, SimpleGrid, Stack, Text, Title } from '@mantine/core';
import { useEffect, useState } from 'react';
import type { PatternPreview } from '../contracts';
import { ErrorNote } from '../components/common';
import { ArrowRightIcon, EndMarkIcon, StartMarkIcon } from '../components/icons';
import { useDelayedFlag } from '../components/timing';
import { usePatternStore } from '../state/patternContext';
import { contactStyle, duration, LAYER_CHANGE_LABEL, length, mm, num, percent, RULE_TITLE, seconds, segmentStyle, spacingSummary } from '../state/patterns';
import { PatternSvg } from './PatternSvg';

function Swatch({ color, dashed = false, round = false }: { color: string; dashed?: boolean; round?: boolean }) {
  return (
    <Box
      aria-hidden
      style={{
        width: 18,
        height: round ? 10 : 4,
        borderRadius: round ? 5 : 2,
        background: dashed ? 'transparent' : color,
        borderTop: dashed ? `2px dashed ${color}` : undefined,
        flexShrink: 0,
      }}
    />
  );
}

/** Legende aus dem, was die Vorschau wirklich enthält; neue Segment- und Kontaktarten erscheinen von selbst. */
function Legend({ preview }: { preview: PatternPreview }) {
  const kinds = [...new Set(preview.paths.flatMap((p) => p.segments.map((s) => s.kind)))];
  const contacts = [...new Set(preview.contacts.map((c) => c.kind))];
  return (
    <Group gap="md" wrap="wrap" data-testid="pattern-legend">
      {kinds.map((k) => (
        <Group gap={6} wrap="nowrap" key={k} data-testid={`legend-kind-${k}`}>
          <Swatch color={segmentStyle(k).color} />
          <Text size="xs">{segmentStyle(k).label}</Text>
        </Group>
      ))}
      {contacts.map((k) => (
        <Group gap={6} wrap="nowrap" key={k} data-testid={`legend-contact-${k}`}>
          <Swatch color={contactStyle(k).color} round />
          <Text size="xs">{contactStyle(k).label}</Text>
        </Group>
      ))}
      <Group gap={6} wrap="nowrap">
        <Swatch color="var(--mantine-color-dimmed)" dashed />
        <Text size="xs">nächste Schicht (umgekehrt)</Text>
      </Group>
      <Group gap={6} wrap="nowrap">
        <Box c="var(--mantine-color-green-7)">
          <StartMarkIcon />
        </Box>
        <Text size="xs">Start</Text>
      </Group>
      <Group gap={6} wrap="nowrap">
        <EndMarkIcon />
        <Text size="xs">Ende</Text>
      </Group>
      <Group gap={6} wrap="nowrap">
        <ArrowRightIcon size={14} />
        <Text size="xs">Druckrichtung</Text>
      </Group>
      <Group gap={6} wrap="nowrap">
        <Box aria-hidden style={{ width: 12, height: 12, borderRadius: 6, border: '2px solid var(--mantine-color-red-6)' }} />
        <Text size="xs">Regelverstoß</Text>
      </Group>
    </Group>
  );
}

/** Kennzahl; `dim`: Die Vorschau rechnet neu, der alte Wert bleibt gedämpft stehen. */
function Stat({ id, label, value, hint, color, dim = false }: { id: string; label: string; value: string; hint?: string; color?: string; dim?: boolean }) {
  return (
    <Paper withBorder p="xs" data-testid={`pat-stat-${id}`} data-dim={dim}>
      <Text size="xs" c="dimmed">
        {label}
      </Text>
      {/* „dimmed“ (Grau 7) ist für Fließtext kontrastreich und hebt sich von Schwarz kaum ab; der alte Wert verblasst deshalb sichtbar, nur solange gerechnet wird. */}
      <Text fw={700} size="md" c={dim ? undefined : color} style={{ fontVariantNumeric: 'tabular-nums', opacity: dim ? 0.45 : 1, transition: 'opacity 150ms' }}>
        {value}
      </Text>
      {hint ? (
        <Text size="xs" c="dimmed">
          {hint}
        </Text>
      ) : null}
    </Paper>
  );
}

function largestCell(preview: PatternPreview): { area: number; span: number } {
  const paths = preview.metrics.paths;
  return {
    area: Math.max(0, ...paths.map((p) => p.max_cell_area_mm2 ?? 0)),
    span: Math.max(0, ...paths.map((p) => p.max_cell_span_mm ?? 0)),
  };
}

/**
 * Infokacheln über der Vorschau, beim Scrollen immer sichtbar: Füllgrad, Wandberührung (nur bei
 * Mustern, die sie melden), Druckzeit, Material, Musterregeln. Farbe nur für den aktuellen Stand.
 */
function KeyStats({ preview, stale, dim }: { preview: PatternPreview; stale: boolean; dim: boolean }) {
  const target = usePatternStore((s) => s.fillTarget);
  const m = preview.metrics;
  // `?? null`: Ein Server älteren Stands liefert die Felder nicht, die Kacheln zeigen dann „–“
  const fill = m.fill_ratio ?? null;
  const cell = largestCell(preview);
  const gap = m.wall_gap_mm ?? null;
  const touching = gap !== null && Math.max(...gap) <= 0.05;
  const errors = preview.violations.filter((v) => v.severity === 'error').length;
  const warnings = preview.violations.length - errors;
  const tone = (c: string) => (stale ? undefined : c);
  const fillHint = [
    fill !== null ? `Hohlraum ${percent(1 - fill)}` : null,
    cell.area > 0 ? `größte Zelle ${num(cell.area / 100, 0)} cm²` : null,
    target !== null ? `Ziel ${num(target, 1)} %` : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Box data-testid="pattern-key-stats" style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--mantine-color-body)', paddingBottom: 4 }}>
      <SimpleGrid cols={{ base: 2, sm: 3, lg: gap ? 5 : 4 }} spacing="xs">
        <Stat id="fill" label="Füllgrad" value={percent(fill)} hint={fillHint || undefined} dim={dim} />
        {gap ? (
          <Stat
            id="wall"
            label="Wandberührung"
            value={touching ? 'berührt' : `Spalt ${mm(Math.max(...gap), 1)}`}
            hint={touching ? 'äußere Schleifen an beiden Endkappen' : `links ${mm(gap[0], 1)}, rechts ${mm(gap[1], 1)}`}
            color={tone(touching ? 'green' : 'orange')}
            dim={dim}
          />
        ) : null}
        <Stat id="time" label="Druckzeit je Schicht" value={seconds(m.print_time_s)} hint={`${duration(m.print_time_per_m_height_s)} je m Wandhöhe, ${num(m.v_print_mm_s, 0)} mm/s`} dim={dim} />
        <Stat id="material" label="Material je Meter" value={`${num(m.material_l_per_m_layer, 2)} l`} hint={`je m Wand und Schicht, ${num(m.material_l_per_m2, 1)} l/m²`} dim={dim} />
        <Stat
          id="rules"
          label="Musterregeln M1–M7"
          value={errors ? `${errors} Fehler` : warnings ? `${warnings} ${warnings === 1 ? 'Warnung' : 'Warnungen'}` : 'eingehalten'}
          hint={errors && warnings ? `dazu ${warnings} ${warnings === 1 ? 'Warnung' : 'Warnungen'}` : stale ? 'Stand der letzten Vorschau' : undefined}
          color={tone(errors ? 'red' : warnings ? 'orange' : 'green')}
          dim={dim}
        />
      </SimpleGrid>
    </Box>
  );
}

function Metrics({ preview, dim }: { preview: PatternPreview; dim: boolean }) {
  const m = preview.metrics;
  const w = Number(preview.params.bead_width_mm ?? 30);
  const byKind = new Map<string, { count: number; length_mm: number }>();
  for (const p of m.paths)
    for (const [k, v] of Object.entries(p.contacts_by_kind)) {
      const cur = byKind.get(k) ?? { count: 0, length_mm: 0 };
      byKind.set(k, { count: cur.count + v.count, length_mm: cur.length_mm + v.length_mm });
    }
  const { area: cellArea, span: cellSpan } = largestCell(preview);
  const nCells = m.paths.reduce((a, p) => a + p.n_cells, 0);
  const lc = preview.layer_change;
  return (
    <SimpleGrid cols={{ base: 2, sm: 3, xl: 4 }} spacing="xs" data-testid="pattern-metrics">
      <Stat dim={dim} id="length" label="Pfadlänge je Schicht" value={length(m.path_length_mm)} hint={`${m.strands} ${m.strands === 1 ? 'Strang' : 'Stränge'}`} />
      <Stat
        id="cells"
        label="Zellen"
        value={nCells ? `${nCells} ${nCells === 1 ? 'Zelle' : 'Zellen'}` : 'keine'}
        hint={nCells ? `größte ${num(cellArea / 100, 0)} cm², Spannweite ${num(cellSpan, 0)} mm` : undefined}
      />
      <Stat
        id="contacts"
        label="Kontakte"
        value={`${m.contacts} · ${length(m.contact_length_mm)}`}
        hint={[...byKind.entries()].map(([k, v]) => `${v.count} × ${contactStyle(k).label} (${num(v.length_mm, 0)} mm)`).join(', ') || undefined}
      />
      <Stat dim={dim} id="joints" label="Fugenabstand" value={spacingSummary(m.joint_spacing_mm)} />
      <Stat dim={dim} id="straight" label="Längste gerade Außenstrecke" value={mm(m.longest_straight_outer_mm, 0)} hint="je kürzer, desto weniger Rissneigung" />
      <Stat dim={dim} id="radius" label="Kleinster Radius" value={mm(m.min_radius_mm, 1)} hint={`Ziel ≥ w = ${num(w, 0)} mm`} />
      <Stat dim={dim} id="clearance" label="Kleinster Strangabstand" value={mm(m.min_clearance_mm, 1)} />
      <Stat dim={dim} id="coverage" label="Schalenabdeckung" value={`${num(m.shell_coverage * 100, 1)} %`} hint="Anteil des Schalenbereichs unter Raupen" />
      <Stat
        id="layer-change"
        label="Schichtwechsel"
        value={lc ? (LAYER_CHANGE_LABEL[lc.status] ?? lc.status) : '–'}
        hint={lc ? `waagrecht ${num(lc.distance_mm, 1)} mm` : undefined}
      />
    </SimpleGrid>
  );
}

function FitInfo({ preview }: { preview: PatternPreview }) {
  if (preview.fit.length === 0) return null;
  return (
    <Paper withBorder p="sm" data-testid="pattern-fit">
      <Text size="sm" fw={600}>
        Anpassung an die Modullänge
      </Text>
      <Stack gap={2} mt={4}>
        {preview.fit.map((f, i) => (
          <Text size="sm" key={i} data-testid={`pattern-fit-${i}`}>
            {f.count} {f.count === 1 ? 'Feld' : 'Felder'} à {num(f.length_mm, 1)} mm
            {Math.abs(f.deviation_mm) >= 0.05
              ? ` (Ziel ${num(f.target_mm, 1)} mm, Abweichung ${f.deviation_mm > 0 ? '+' : ''}${num(f.deviation_mm, 1)} mm)`
              : ' (Ziel getroffen)'}{' '}
            <Text span size="xs" c="dimmed">
              {preview.fit.length > 1 ? `Insel ${f.island}, ${f.key}, ` : ''}Länge gesamt {num(f.total_mm, 0)} mm
            </Text>
          </Text>
        ))}
      </Stack>
    </Paper>
  );
}

function Violations({ preview, selected, onSelect, stale }: { preview: PatternPreview; selected: number | null; onSelect: (i: number | null) => void; stale: boolean }) {
  const v = preview.violations;
  const errors = v.filter((x) => x.severity === 'error').length;
  return (
    <Stack gap={4} data-testid="pattern-violations">
      <Group gap="xs">
        <Title order={5}>Musterregeln M1–M7</Title>
        {v.length === 0 ? (
          // Grün nur für den aktuellen Stand: Rechnet der Kern noch oder schlug die Anfrage fehl, gilt das Ergebnis der alten Einstellung.
          <Badge color={stale ? 'gray' : 'green'} variant={stale ? 'light' : 'filled'} data-testid="pattern-rules-ok" data-stale={stale}>
            {stale ? 'alle eingehalten (letzte Vorschau)' : 'alle eingehalten'}
          </Badge>
        ) : (
          <Badge color={errors ? 'red' : 'orange'} variant="filled" data-testid="pattern-rules-bad">
            {`${errors} Fehler, ${v.length - errors} ${v.length - errors === 1 ? 'Warnung' : 'Warnungen'}`}
          </Badge>
        )}
      </Group>
      {v.map((x, i) => (
        <Paper
          key={i}
          withBorder
          p={6}
          component="button"
          type="button"
          onClick={() => onSelect(selected === i ? null : i)}
          aria-pressed={selected === i}
          data-testid={`pattern-violation-${i}`}
          data-severity={x.severity}
          style={{
            textAlign: 'left',
            cursor: 'pointer',
            background: 'transparent',
            color: 'inherit',
            borderColor: x.severity === 'error' ? 'var(--mantine-color-red-6)' : 'var(--mantine-color-orange-6)',
            borderWidth: selected === i ? 2 : 1,
          }}
        >
          <Group gap="xs" wrap="nowrap" align="flex-start">
            <Badge color={x.severity === 'error' ? 'red' : 'orange'} variant="light" style={{ flexShrink: 0 }}>
              {x.rule}
            </Badge>
            <Text size="sm">
              <Text span fw={600}>
                {RULE_TITLE[x.rule] ?? ''}
              </Text>
              {RULE_TITLE[x.rule] ? ': ' : ''}
              {x.message}
              {x.value !== null && x.limit !== null ? (
                <Text span size="xs" c="dimmed">
                  {' '}
                  (Wert {num(x.value, 2)}, Grenze {num(x.limit, 2)})
                </Text>
              ) : null}
            </Text>
          </Group>
        </Paper>
      ))}
    </Stack>
  );
}

/** Hauptfläche des Mustererstellers: Draufsicht, Legende, Kennzahlen, Regelverstöße. */
export function PatternWorkspace() {
  const preview = usePatternStore((s) => s.preview);
  const busy = usePatternStore((s) => s.busy);
  const error = usePatternStore((s) => s.previewError);
  const errorStatus = usePatternStore((s) => s.previewErrorStatus);
  const catalogError = usePatternStore((s) => s.catalogError);
  const loadCatalog = usePatternStore((s) => s.loadCatalog);
  const refresh = usePatternStore((s) => s.refresh);
  const [selected, setSelected] = useState<number | null>(null);
  // Die Auswahl ist ein Index in die Verstoßliste; mit jeder neuen Vorschau zeigt er auf etwas anderes.
  useEffect(() => setSelected(null), [preview]);
  const inputError = errorStatus === 400 || errorStatus === 422;
  // Ladeanzeige erst nach 0,3 s; bis dahin bleibt die alte Vorschau unverändert stehen. `pattern-busy` steht im
  // DOM, solange gerechnet wird (Tests warten darauf), sichtbar wird es erst mit der Anzeige.
  const showBusy = useDelayedFlag(busy);
  const stale = showBusy || error !== null;
  return (
    <Box h="100%" style={{ overflowY: 'auto', overflowX: 'hidden', minWidth: 0 }} data-testid="pattern-workspace" aria-busy={busy}>
      <Stack gap="sm">
        <Group justify="space-between" wrap="nowrap">
          <Title order={3}>Muster</Title>
          {busy ? (
            <Group gap={6} data-testid="pattern-busy" data-visible={showBusy} role="status" style={{ display: showBusy ? 'flex' : 'none' }}>
              <Loader size="xs" />
              <Text size="xs" c="var(--mantine-color-blue-text)">
                rechnet neu, alte Werte bleiben stehen …
              </Text>
            </Group>
          ) : null}
          {preview && !showBusy ? (
            <Text size="xs" c="dimmed" data-testid="pattern-timing">
              Vorschau in {num(preview.timing_ms.api ?? preview.timing_ms.total, 0)} ms
            </Text>
          ) : null}
        </Group>
        {catalogError ? (
          <Stack gap={4}>
            <ErrorNote
              message="Der Musterkatalog konnte nicht geladen werden. Ist der Server gestartet?"
              detail={catalogError}
              testid="pattern-catalog-error"
              retry={{ label: 'Katalog neu laden', onClick: () => void loadCatalog(), testid: 'pattern-catalog-retry' }}
            />
          </Stack>
        ) : null}
        {error && inputError ? (
          // 400/422: Die Meldung des Kerns ist deutscher Klartext zur Einstellung.
          <Alert color="red" title="Diese Einstellung ergibt keine Vorschau" data-testid="pattern-error" data-kind="input">
            <Text size="sm">{error}</Text>
            <Text size="xs" c="dimmed">
              {preview ? 'Angezeigt bleibt die letzte gültige Vorschau. ' : ''}Regler zurücksetzen oder anders einstellen.
            </Text>
          </Alert>
        ) : null}
        {error && !inputError ? (
          // Netz- oder Serverfehler: Klartext mit Handlung, die rohe Meldung nur ausklappbar.
          <Stack gap={4} data-testid="pattern-error" data-kind="server">
            <ErrorNote
              message={`Der Server hat keine Vorschau geliefert. Ist er gestartet?${preview ? ' Angezeigt bleibt die letzte gültige Vorschau.' : ''}`}
              detail={error}
              testid="pattern-server-error"
              retry={{ label: 'Vorschau neu anfordern', onClick: refresh, testid: 'pattern-retry' }}
            />
          </Stack>
        ) : null}
        {preview ? (
          <>
            {!preview.ok ? (
              <Alert color="red" title="Das Muster verletzt Regeln" data-testid="pattern-invalid">
                <Text size="sm">So ließe es sich nicht ohne Absetzen oder Kreuzung drucken. Die Stellen sind rot markiert.</Text>
              </Alert>
            ) : null}
            {preview.notes.length ? (
              // Was das gewählte Muster nicht wie gewählt druckt (Infill entfällt, Rückfall auf Schalen …)
              <Alert color="yellow" title="Hinweise zum Muster" data-testid="pattern-notes">
                <Stack gap={2}>
                  {preview.notes.map((n, i) => (
                    <Text size="sm" key={i} data-testid={`pattern-note-${i}`}>
                      {n}
                    </Text>
                  ))}
                </Stack>
              </Alert>
            ) : null}
            <KeyStats preview={preview} stale={stale} dim={showBusy} />
            <Paper withBorder p="xs" pos="relative" style={{ opacity: showBusy ? 0.55 : error ? 0.7 : 1, overflow: 'hidden' }}>
              {showBusy ? <Progress value={100} animated striped size={3} radius={0} aria-label="Vorschau rechnet" style={{ position: 'absolute', top: 0, left: 0, right: 0 }} /> : null}
              <PatternSvg preview={preview} selectedViolation={selected} />
            </Paper>
            <Legend preview={preview} />
            <FitInfo preview={preview} />
            <Title order={5}>Weitere Kennzahlen</Title>
            <Metrics preview={preview} dim={showBusy} />
            <Violations preview={preview} selected={selected} onSelect={setSelected} stale={stale} />
          </>
        ) : !error && !catalogError ? (
          <Text c="dimmed" data-testid="pattern-loading">
            Vorschau wird berechnet …
          </Text>
        ) : null}
      </Stack>
    </Box>
  );
}
