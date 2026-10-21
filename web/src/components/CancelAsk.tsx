import { Button, Group, Stack, Text } from '@mantine/core';
import { useEffect, useId, useRef, type KeyboardEvent } from 'react';

/**
 * Rückfrage vor dem Abbrechen einer Rechnung, gleich in der Fortschrittskarte und an der Kopfzeilen-Pille. Der Fokus
 * springt beim Erscheinen auf „Weiterrechnen“ (die sichere Wahl: zweimal Enter bricht nichts ab); Escape heißt
 * ebenfalls weiterrechnen. Wohin der Fokus danach zurückgeht, entscheidet der Aufrufer.
 */
export function CancelAsk({ testid, onKeep, onConfirm, stacked = false }: { testid: string; onKeep: () => void; onConfirm: () => void; stacked?: boolean }) {
  const keep = useRef<HTMLButtonElement>(null);
  const labelId = useId();
  useEffect(() => {
    keep.current?.focus();
  }, []);
  const group = {
    gap: 'xs',
    role: 'group',
    'aria-labelledby': labelId,
    'data-testid': `${testid}-ask`,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Escape') onKeep();
    },
  } as const;
  const body = (
    <>
      <Text id={labelId} size="sm" fw={600} maw={stacked ? 260 : undefined}>
        Rechnung wirklich abbrechen? Das bisher Gerechnete wird verworfen.
      </Text>
      <Group gap="xs" justify="flex-end">
        <Button ref={keep} data-autofocus variant="default" size="sm" onClick={onKeep} data-testid={`${testid}-keep`}>
          Weiterrechnen
        </Button>
        <Button color="red" size="sm" onClick={onConfirm} data-testid={`${testid}-confirm`}>
          Ja, abbrechen
        </Button>
      </Group>
    </>
  );
  return stacked ? (
    <Stack {...group}>{body}</Stack>
  ) : (
    <Group {...group} justify="flex-end" wrap="wrap">
      {body}
    </Group>
  );
}
