import { Badge, Paper, Table, Text } from '@mantine/core';
import type { ReactNode } from 'react';
import type { Trajectory } from '../contracts';
import { useAppStore } from '../state/storeContext';
import { sampleAt } from './clock';
import { layerReadout } from './findings';
import { KIND_LABEL, STATUS_BADGE, STATUS_LABEL, clock, linkLabel, mm, obstacleLabel } from './labels';

function Row({ label, testid, children }: { label: string; testid?: string; children: ReactNode }) {
  return (
    <Table.Tr>
      <Table.Td c="dimmed" w={104} pl={0}>
        {label}
      </Table.Td>
      <Table.Td data-testid={testid} style={{ fontVariantNumeric: 'tabular-nums' }}>
        {children}
      </Table.Td>
    </Table.Tr>
  );
}

/** „Bei t“: Befund des Samples zur Uhrzeit, aus demselben Index wie Szene und Dock. */
export function PlayerReadout({ trajectory: tr, layers }: { trajectory: Trajectory; layers: number }) {
  const t = useAppStore((s) => s.t);
  const i = sampleAt(tr.t_s, t);
  const status = tr.status[i] ?? 'ok';
  const d = tr.d_mm[i];
  const pair = tr.pair[i];
  return (
    <Paper withBorder p="sm" component="section" aria-labelledby="sim-now-title" data-testid="sim-now">
      <Text fw={600} size="sm" mb={6} id="sim-now-title" style={{ fontVariantNumeric: 'tabular-nums' }}>
        Bei {clock(t)} min
      </Text>
      <Table withRowBorders={false} verticalSpacing={3} fz="sm" data-testid="player-readout" data-index={i} data-status={status}>
        <Table.Tbody>
          <Row label="Status">
            <Badge color={STATUS_BADGE[status]} variant="filled" tt="none" data-testid="player-status">
              {STATUS_LABEL[status]}
            </Badge>
          </Row>
          <Row label="Abstand" testid="player-distance">
            {typeof d === 'number' ? mm(d) : 'keiner (unerreichbar)'}
            {pair ? ` · ${linkLabel(pair[0])} ↔ ${obstacleLabel(pair[1])}` : ''}
          </Row>
          <Row label="Schicht" testid="player-layer">
            {layerReadout(tr.layer[i] ?? 0, layers)}
          </Row>
          <Row label="Ring" testid="player-ring">
            {tr.ring[i] ?? 0} · {KIND_LABEL[tr.kind[i] ?? 'print']}
          </Row>
          <Row label="Armstellung" testid="player-branch">
            {tr.branch[i] ?? '–'}
          </Row>
          <Row label="Bahnpunkt" testid="player-index">
            {(i + 1).toLocaleString('de-DE')} von {tr.t_s.length.toLocaleString('de-DE')}
          </Row>
        </Table.Tbody>
      </Table>
    </Paper>
  );
}
