import { Anchor, Badge, Button, Group, SegmentedControl, Select, Stack, Text } from '@mantine/core';
import { useEffect, useMemo } from 'react';
import { usePatternStore, usePatternStoreApi } from '../state/patternContext';
import {
  choiceForSelection,
  choiceSummary,
  isDefaultPattern,
  LAYER_ORDER_OPTIONS,
  patternChanged,
  selectionOf,
  type LayerOrderChoice,
} from '../state/patternChoice';
import { useAppStore } from '../state/storeContext';
import { useSetView } from '../state/viewContext';
import { Reason } from './common';
import { ArrowRightIcon } from './icons';
import { PatternCards } from './PatternCards';

const NONE = { value: 'none', label: 'Kein Muster (Standard)' };

/**
 * Musterwahl im Ablauf: Muster als Bildkarten, gespeicherte Vorlagen (und alle Muster) in der Auswahlliste, dazu
 * die Schichtfolge. Der Standard (kein Muster, Schichtfolge „Standard“) schneidet wie bisher. Namen und Rollen
 * kommen aus dem Katalog der API; die Wahl geht als Jobparameter bis in den Lauf (`pattern_preset`,
 * `infill_pattern`, `outfill_pattern`, `layer_order`, `pattern_params`).
 */
export function PatternChoice() {
  const choice = useAppStore((s) => s.patternChoice);
  const replace = useAppStore((s) => s.replacePatternChoice);
  const setChoice = useAppStore((s) => s.setPatternChoice);
  const reset = useAppStore((s) => s.resetPatternChoice);
  const catalog = usePatternStore((s) => s.catalog);
  const catalogError = usePatternStore((s) => s.catalogError);
  const patternStore = usePatternStoreApi();
  const setView = useSetView();

  useEffect(() => {
    if (patternStore.getState().catalog === null) void patternStore.getState().loadCatalog();
  }, [patternStore]);

  const data = useMemo(() => {
    const base = new Set(catalog?.base_patterns ?? ['schalen']);
    const groups = [
      {
        group: 'Gespeicherte Muster',
        items: (catalog?.presets ?? []).map((p) => ({
          value: `preset:${p.id}`,
          // Preset und Muster heißen oft gleich (z. B. „Sinuswelle“); der Zusatz hält die Einträge auseinander.
          label: `${p.preset.name} (${p.source === 'user' ? 'eigenes' : 'Vorlage'})`,
        })),
      },
      {
        group: 'Füllung im Hohlraum (Infill)',
        items: (catalog?.patterns ?? []).filter((p) => p.role === 'infill' && !base.has(p.name)).map((p) => ({ value: `infill:${p.name}`, label: p.label })),
      },
      {
        group: 'Außenhaut (Outfill)',
        items: (catalog?.patterns ?? []).filter((p) => p.role === 'outfill' && !base.has(p.name)).map((p) => ({ value: `outfill:${p.name}`, label: p.label })),
      },
      {
        group: 'Ganze Wand',
        items: (catalog?.patterns ?? []).filter((p) => p.role === 'full' && !base.has(p.name)).map((p) => ({ value: `outfill:${p.name}`, label: p.label })),
      },
    ].filter((g) => g.items.length > 0);
    const all = [NONE, ...groups.flatMap((g) => g.items)];
    // Eine Wahl, die der Katalog nicht kennt (z. B. aus der Musterwerkstatt), bleibt sichtbar.
    const current = selectionOf(choice);
    const extra = all.some((o) => o.value === current) ? [] : [{ value: current, label: choiceSummary(choice, catalog).split(' · ')[0] ?? current }];
    return [NONE, ...extra, ...groups];
  }, [catalog, choice]);

  const changed = patternChanged(choice);
  const selection = selectionOf(choice);
  const none = selection === 'none';
  const nParams = (() => {
    try {
      return Object.keys(JSON.parse(choice.pattern_params || '{}') as object).length;
    } catch {
      return 0;
    }
  })();
  const select = (v: string) => replace(choiceForSelection(v, choice));
  // „In der Werkstatt anpassen“ öffnet die Werkstatt auf dem hier gewählten Muster bzw. der Vorlage. Ist sie dort
  // schon gewählt, bleiben ihre Regler stehen.
  const openWorkshop = () => {
    const ps = patternStore.getState();
    const name = choice.infill_pattern !== 'none' ? choice.infill_pattern : choice.outfill_pattern !== 'none' ? choice.outfill_pattern : null;
    if (choice.pattern_preset && ps.presetId !== choice.pattern_preset && ps.catalog?.presets.some((p) => p.id === choice.pattern_preset)) {
      ps.selectPreset(choice.pattern_preset);
    } else if (!choice.pattern_preset && name && ps.pattern !== name && ps.catalog?.patterns.some((p) => p.name === name)) {
      ps.selectPattern(name);
    }
    setView('pattern');
  };

  return (
    <Stack gap="xs" component="section" aria-labelledby="pattern-choice-title" data-testid="pattern-choice" data-changed={changed > 0}>
      <Group justify="space-between" gap="xs" style={{ rowGap: 4 }}>
        <Group gap="xs" wrap="nowrap">
          <Text fw={600} id="pattern-choice-title">
            Druckmuster
          </Text>
          {changed ? (
            <Badge variant="light" data-testid="pattern-choice-changed">
              {changed} geändert
            </Badge>
          ) : null}
        </Group>
        {changed ? (
          <Button variant="default" size="compact-xs" onClick={reset} data-testid="pattern-choice-reset">
            Auf Standard
          </Button>
        ) : null}
      </Group>

      <PatternCards selection={selection} onSelect={select} />

      <Select
        label="Alle Muster und gespeicherten Vorlagen"
        size="xs"
        allowDeselect={false}
        data={data}
        value={selection}
        onChange={(v) => v && select(v)}
        comboboxProps={{ withinPortal: true }}
        data-testid="pattern-choice-select"
      />
      <Reason text={catalogError && !catalog ? 'Der Musterkatalog ist nicht erreichbar. Ohne ihn lässt sich kein Muster wählen; der Lauf schneidet dann wie bisher.' : null} testid="pattern-choice-reason" />

      <Stack gap={2}>
        <Text size="xs" fw={500} id="pattern-choice-order-label">
          Schichtfolge
        </Text>
        <SegmentedControl
          fullWidth
          size="xs"
          data={LAYER_ORDER_OPTIONS}
          value={choice.layer_order}
          onChange={(v) => setChoice({ layer_order: v as LayerOrderChoice })}
          aria-labelledby="pattern-choice-order-label"
          data-testid="pattern-choice-order"
        />
        <Text size="xs" c="dimmed">
          {none && !choice.layer_order
            ? 'Standard: wie bisher (jede Schicht in derselben Richtung).'
            : choice.layer_order === 'same'
              ? 'Gleich: jede Schicht in derselben Richtung, der Schichtwechsel läuft schräg.'
              : choice.layer_order === 'alternate'
                ? 'Wechselnd: jede zweite Schicht läuft rückwärts, der Schichtwechsel ist ein reiner Hub nach oben.'
                : choice.pattern_preset
                  ? 'Standard: Schichtfolge des gespeicherten Musters.'
                  : 'Standard: mit Muster wechselnd, der Schichtwechsel ist ein reiner Hub nach oben.'}
        </Text>
      </Stack>

      <Group justify="space-between" gap="xs" wrap="nowrap" align="flex-start">
        <Text size="xs" c="dimmed" data-testid="pattern-choice-summary" style={{ minWidth: 0 }}>
          {choiceSummary(choice, catalog)}
          {nParams ? ' (aus der Musterwerkstatt)' : ''}
        </Text>
        <Anchor
          component="button"
          type="button"
          size="xs"
          fw={600}
          onClick={openWorkshop}
          data-testid="pattern-choice-open-builder"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0, whiteSpace: 'nowrap' }}
        >
          In der Werkstatt anpassen
          <ArrowRightIcon size={14} />
        </Anchor>
      </Group>
      {isDefaultPattern(choice) ? null : (
        <Text size="xs" c="dimmed">
          Strangbreite, Schichthöhe, Abtastabstand und Verbinder gelten aus den Druckeinstellungen.
        </Text>
      )}
    </Stack>
  );
}
