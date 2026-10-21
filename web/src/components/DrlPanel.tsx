import { Alert, Box, Button, Group, Loader, SegmentedControl, Stack, Text, Title } from '@mantine/core';
import { useEffect, useMemo, useState } from 'react';
import { DIALECTS, dialectOf, drlFileName, drlInfo, formatSize, lineNumbers, splitHeader, type Dialect } from '../state/exportPlan';
import { useAppStore } from '../state/storeContext';
import { CopyButton, ErrorNote } from './common';
import { useProgramRows } from './ExportTable';
import { CheckIcon, DownloadIcon, WarningIcon } from './icons';
import { saveText } from './saveFile';
import { useDelayedFlag, useFlash } from './timing';

const RULE = '1px solid var(--mantine-color-default-border)';

interface DrlText {
  /** Text des zuletzt geladenen Programms (beim Wechsel bleibt der alte gedämpft stehen, bis der neue da ist). */
  text: string | null;
  /** `text` gehört zu Modul und Dialekt der Anfrage. */
  fresh: boolean;
  loading: boolean;
  error: { message: string; detail: string } | null;
  retry: () => void;
}

/** Lädt das Programm eines Moduls im Dialekt über den Zwischenspeicher des Stores. */
function useDrlText(partId: string | null, d: Dialect): DrlText {
  const runId = useAppStore((s) => s.run?.runId ?? null);
  const loadDrl = useAppStore((s) => s.loadDrl);
  const key = runId && partId ? `${runId}|${partId}|${d}` : null;
  const [loaded, setLoaded] = useState<{ key: string; text: string } | null>(null);
  const [failed, setFailed] = useState<{ key: string; message: string; detail: string } | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!key || !partId) return;
    let alive = true;
    setFailed(null);
    loadDrl(partId, d).then(
      (text) => {
        if (alive) setLoaded({ key, text });
      },
      (e: unknown) => {
        if (alive) {
          setFailed({
            key,
            message: `Das ${d}-Programm für ${partId} konnte nicht geladen werden. Erneut versuchen.`,
            detail: e instanceof Error ? e.message : String(e),
          });
        }
      },
    );
    return () => {
      alive = false;
    };
  }, [key, partId, d, loadDrl, attempt]);
  const fresh = loaded !== null && loaded.key === key;
  const error = failed && failed.key === key ? { message: failed.message, detail: failed.detail } : null;
  return { text: loaded?.text ?? null, fresh, loading: key !== null && !fresh && !error, error, retry: () => setAttempt((a) => a + 1) };
}

/**
 * Schritt 4, Hauptfläche: das DRL-Programm des gewählten Moduls statt der 3D-Ansicht. Kopf mit Modul, Dialekt und
 * Kennzahlen, daneben Dialektwahl (dieselbe wie in der Seitenleiste), Kopieren und Herunterladen; darunter der Text
 * mit Zeilennummern in einem eigenen Scrollkasten. Der Kopfkommentar (Provenienz, Annahmen) ist gedämpft.
 */
export function DrlPanel() {
  const show = useAppStore((s) => s.step === 'export' && s.run !== null);
  return show ? <DrlPanelBody /> : null;
}

function DrlPanelBody() {
  const scenario = useAppStore((s) => s.run?.summary.scenario_id || 'lauf');
  const dialect = useAppStore((s) => dialectOf(s.params));
  const setParam = useAppStore((s) => s.setParam);
  const { rows, current } = useProgramRows();
  const row = rows.find((r) => r.partId === current) ?? null;
  const drl = useDrlText(current, dialect);
  const info = useMemo(() => (drl.text === null ? null : drlInfo(drl.text)), [drl.text]);
  const numbers = useMemo(() => (info ? lineNumbers(info.lines) : ''), [info]);
  const [head, body] = useMemo(() => (drl.text === null || !info ? ['', ''] : splitHeader(drl.text, info.headerLines)), [drl.text, info]);
  const showLoading = useDelayedFlag(drl.loading);
  const saved = useFlash();
  if (!current) return null;
  const file = drlFileName(scenario, current, dialect);
  const printable = row?.printable ?? false;
  const ready = drl.fresh && drl.text !== null;

  return (
    <Box
      data-testid="drl-panel"
      data-part={current}
      data-dialect={dialect}
      data-ready={ready}
      style={{ position: 'absolute', inset: 0, zIndex: 30, display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--mantine-color-body)' }}
    >
      <Stack gap={2}>
        <Group justify="space-between" align="center" gap="sm" wrap="nowrap">
          <Title order={2} size="h4" data-testid="drl-title" style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
            Vorschau {current} · Dialekt {dialect}
          </Title>
          <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
            {showLoading ? <Loader size={16} aria-label="Programm wird geladen" data-testid="drl-loading" /> : null}
            <Text size="xs" c="dimmed" visibleFrom="lg">
              Dialekt
            </Text>
            <SegmentedControl
              size="xs"
              value={dialect}
              onChange={(v) => setParam('dialect', v)}
              data={DIALECTS.map((d) => ({ value: d, label: <span data-testid={`view-${current}-${d}`}>{d}</span> }))}
              aria-label="Dialekt"
              data-testid="drl-dialect"
            />
            <CopyButton text={drl.text ?? ''} disabled={!ready} testid="drl-copy" size="compact-sm" variant="default" />
            <Button
              size="compact-sm"
              variant={saved.active ? 'light' : 'default'}
              color={saved.active ? 'green' : undefined}
              leftSection={saved.active ? <CheckIcon size={12} /> : <DownloadIcon size={14} />}
              disabled={!ready || !printable}
              onClick={() => {
                if (drl.text === null) return;
                saveText(file, drl.text);
                saved.flash();
              }}
              data-testid="drl-download"
              aria-live="polite"
            >
              {saved.active ? 'Gespeichert' : 'Herunterladen'}
            </Button>
          </Group>
        </Group>
        <Text size="sm" c="dimmed" data-testid="drl-meta" style={{ fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
          {file}
          {info ? (
            <>
              {' · '}
              <span data-testid="drl-header-count">Kopfkommentar: {info.headerLines} Zeilen</span>
              {` · ${info.lines.toLocaleString('de-DE')} Zeilen · ${formatSize(info.bytes)}`}
            </>
          ) : null}
        </Text>
      </Stack>
      {row && !printable ? (
        <Alert color="red" variant="light" icon={<WarningIcon size={18} />} p="xs" data-testid="drl-blocked">
          <Text size="sm">{row.reason} Das Programm ist nur zur Ansicht da; Herunterladen ist gesperrt.</Text>
        </Alert>
      ) : null}
      {drl.error ? <ErrorNote message={drl.error.message} detail={drl.error.detail} testid="drl-error" retry={{ onClick: drl.retry }} /> : null}
      <Box
        data-testid="drl-scroll"
        role="region"
        aria-label={`Programm ${current}, Dialekt ${dialect}`}
        tabIndex={0}
        style={{ flex: 1, minHeight: 0, overflow: 'auto', border: RULE, borderRadius: 'var(--mantine-radius-md)', background: 'var(--app-dock-bg)' }}
      >
        {drl.text === null ? (
          <Text size="sm" c="dimmed" p="md" data-testid="drl-empty">
            {drl.error ? 'Kein Programm geladen.' : showLoading ? `Programm ${current} (${dialect}) wird geladen …` : null}
          </Text>
        ) : (
          <Box style={{ display: 'flex', minWidth: 'max-content', opacity: drl.fresh ? 1 : 0.45, transition: 'opacity 150ms' }}>
            <Box
              component="pre"
              aria-hidden
              m={0}
              py={12}
              pl={16}
              pr={12}
              ff="monospace"
              fz={13}
              lh="20px"
              ta="right"
              style={{ userSelect: 'none', color: 'var(--mantine-color-dimmed)', position: 'sticky', left: 0, background: 'var(--app-dock-bg)', borderRight: RULE }}
            >
              {numbers}
            </Box>
            <Box component="pre" m={0} py={12} px={16} ff="monospace" fz={13} lh="20px" data-testid="drl-preview">
              <Box component="span" style={{ color: 'var(--mantine-color-dimmed)' }}>
                {head}
              </Box>
              {body}
            </Box>
          </Box>
        )}
      </Box>
    </Box>
  );
}
