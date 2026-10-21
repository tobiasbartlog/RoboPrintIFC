import { Button, Group, NumberInput, Paper, Stack, Text } from '@mantine/core';
import type { PatternInfo, PatternSolveResult } from '../contracts';
import { ErrorNote, Reason } from '../components/common';
import { CheckIcon, StartMarkIcon } from '../components/icons';
import { usePatternStore } from '../state/patternContext';
import { effectiveValue, inRange, mm, num, patternInfo, percent, WALL_CONTACT_PARAM, type PatternValue } from '../state/patterns';

/** Schalter „Wandberührung“: ein Musterregler (bool), der die Berührung bei jeder weiteren Änderung hält. */
function WallContactToggle({ info }: { info: PatternInfo | null }) {
  const overrides = usePatternStore((s) => s.params);
  const reported = usePatternStore((s) => s.preview?.params ?? null);
  const gap = usePatternStore((s) => s.preview?.metrics.wall_gap_mm ?? null);
  const setParam = usePatternStore((s) => s.setParam);
  const spec = info?.params.find((p) => p.name === WALL_CONTACT_PARAM);
  if (!spec) return null;
  const on = effectiveValue(spec, overrides, reported as Record<string, PatternValue | undefined> | null) === true;
  const open = gap !== null && Math.max(...gap) > 0.05;
  return (
    <Stack gap={4}>
      <Button
        variant={on ? 'filled' : 'default'}
        aria-pressed={on}
        onClick={() => setParam(spec.name, !on)}
        leftSection={on ? <CheckIcon /> : <StartMarkIcon size={14} />}
        justify="flex-start"
        data-testid="pattern-wall-contact"
        data-on={on}
      >
        {on ? 'Wandberührung an' : 'Wandberührung aus'}
      </Button>
      <Text size="xs" c="dimmed" data-testid="pattern-wall-contact-hint">
        {on
          ? 'Die äußeren Schleifen berühren die Endkappen. Die Teilung folgt aus der Modullänge; alle anderen Regler bleiben frei, die Berührung bleibt.'
          : open
            ? `An den Enden bleibt ein Spalt von ${mm(Math.max(...gap), 1)}. Einschalten, damit die äußeren Schleifen die Endkappen berühren.`
            : 'Einschalten hält die äußeren Schleifen an den Endkappen, auch wenn sich andere Regler ändern.'}
      </Text>
    </Stack>
  );
}

function SolveSummary({ result, info }: { result: PatternSolveResult; info: PatternInfo | null }) {
  const applyAlternative = usePatternStore((s) => s.applySolveAlternative);
  const specs = new Map((info?.params ?? []).map((p) => [p.name, p]));
  const describe = (keys: string[], values: Record<string, number>) =>
    keys
      .map((k) => {
        const sp = specs.get(k);
        return `${sp?.label ?? k} ${num(values[k], 1)}${sp?.unit ? ` ${sp.unit}` : ''}`;
      })
      .join(', ');
  const changes = describe(result.changed, result.params);
  const applied = changes ? ` Übernommen: ${changes}.` : ' Die Einstellung passte schon.';
  const alt = result.alternative ?? null;
  if (!result.valid) {
    return (
      <Text size="sm" c="red" data-testid="pattern-fill-result" data-reached={false}>
        Keine gültige Einstellung gefunden: Jede Variante verletzt Regeln oder fällt auf Schalen zurück. Andere Maße oder ein anderes Muster wählen.
      </Text>
    );
  }
  return (
    <Stack gap={2}>
      <Text size="sm" c={result.reached ? 'green' : 'orange'} data-testid="pattern-fill-result" data-reached={result.reached}>
        {result.reached
          ? `Füllgrad ${percent(result.fill_ratio)} erreicht (Ziel ${percent(result.target_fill, 0)}).${applied}`
          : `Ziel ${percent(result.target_fill, 0)} ist nicht erreichbar. Am nächsten: ${percent(result.fill_ratio)}${
              result.range ? `; möglich sind ${percent(result.range[0])} bis ${percent(result.range[1])}` : ''
            }.${applied}`}
      </Text>
      {result.warnings > 0 ? (
        <Text size="xs" c="orange" data-testid="pattern-fill-warnings">
          Diese Einstellung hat Warnungen (Ziele wie Radius ≥ w verfehlt), siehe Musterregeln unter der Vorschau.
        </Text>
      ) : null}
      {alt ? (
        <Stack gap={4} data-testid="pattern-fill-alternative">
          <Text size="xs">
            Ohne Warnungen am nächsten: {percent(alt.fill_ratio)}
            {alt.changed.length ? ` (${describe(alt.changed, alt.params)})` : ' (Ausgangseinstellung)'}.
          </Text>
          <Button size="xs" variant="light" w="fit-content" onClick={applyAlternative} data-testid="pattern-fill-alternative-apply">
            Variante ohne Warnungen übernehmen
          </Button>
        </Stack>
      ) : null}
    </Stack>
  );
}

/** Ziel-Füllgrad: Eingabe in %, der Kern sucht die Reglerwerte (`POST /api/patterns/solve`). */
function FillTarget({ info }: { info: PatternInfo | null }) {
  const target = usePatternStore((s) => s.fillTarget);
  const current = usePatternStore((s) => s.preview?.metrics.fill_ratio ?? null);
  const solving = usePatternStore((s) => s.solving);
  const result = usePatternStore((s) => s.solveResult);
  const error = usePatternStore((s) => s.solveError);
  const setFillTarget = usePatternStore((s) => s.setFillTarget);
  const solveFill = usePatternStore((s) => s.solveFill);
  const reason = !info
    ? 'Erst den Musterkatalog laden.'
    : (info.fill_params ?? []).length === 0
      ? 'Dieses Muster hat keine Regler, mit denen sich der Füllgrad einstellen lässt.'
      : target === null
        ? 'Zum Suchen einen Ziel-Füllgrad zwischen 1 und 99 % eingeben.'
        : null;
  return (
    <Stack gap={4}>
      <Group gap="xs" align="flex-end" wrap="nowrap">
        <NumberInput
          label="Ziel-Füllgrad"
          description={`aktuell ${percent(current)}`}
          size="xs"
          w={130}
          min={1}
          max={99}
          step={1}
          hideControls
          clampBehavior="blur"
          decimalSeparator=","
          value={target ?? ''}
          onChange={(v) => setFillTarget(typeof v === 'number' && inRange(v, 1, 99) ? v : null)}
          rightSection={
            <Text size="xs" c="dimmed">
              %
            </Text>
          }
          rightSectionPointerEvents="none"
          data-testid="pattern-fill-target"
        />
        <Button size="xs" loading={solving} disabled={reason !== null || solving} onClick={() => void solveFill()} data-testid="pattern-fill-solve">
          Parameter finden
        </Button>
      </Group>
      <Reason text={reason} testid="pattern-fill-reason" />
      {solving ? (
        <Text size="xs" c="dimmed" data-testid="pattern-fill-solving">
          Der Kern probiert Reglerwerte durch, das dauert einige Sekunden …
        </Text>
      ) : null}
      {result ? <SolveSummary result={result} info={info} /> : null}
      {error ? <ErrorNote message="Die Suche nach dem Füllgrad hat nicht geklappt. Ziel oder Muster ändern und erneut suchen." detail={error} testid="pattern-fill-error" /> : null}
    </Stack>
  );
}

/** Kasten „Ausfüllung“ im Seitenpanel: Wandberührung halten und Ziel-Füllgrad. */
export function FillSection() {
  const catalog = usePatternStore((s) => s.catalog);
  const pattern = usePatternStore((s) => s.pattern);
  const info = patternInfo(catalog, pattern);
  return (
    <Paper withBorder p="sm" data-testid="pattern-fill">
      <Stack gap="sm">
        <Text size="sm" fw={600}>
          Ausfüllung
        </Text>
        <WallContactToggle info={info} />
        <FillTarget info={info} />
      </Stack>
    </Paper>
  );
}
