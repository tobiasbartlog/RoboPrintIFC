import { act, renderHook } from '@testing-library/react';
import { useDelayedFlag, useFlash } from './timing';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('useDelayedFlag: unter 0,3 s nichts zeigen', () => {
  it('wird erst nach der Schwelle wahr und fällt sofort zurück', () => {
    const { result, rerender } = renderHook(({ busy }) => useDelayedFlag(busy, 300), { initialProps: { busy: true } });
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(299));
    expect(result.current).toBe(false);
    act(() => vi.advanceTimersByTime(1));
    expect(result.current).toBe(true);
    rerender({ busy: false });
    expect(result.current).toBe(false);
  });

  it('kurze Wartezeit bleibt unsichtbar, auch beim nächsten Mal beginnt die Schwelle neu', () => {
    const { result, rerender } = renderHook(({ busy }) => useDelayedFlag(busy, 300), { initialProps: { busy: true } });
    act(() => vi.advanceTimersByTime(200));
    rerender({ busy: false });
    act(() => vi.advanceTimersByTime(500));
    expect(result.current).toBe(false);
    rerender({ busy: true });
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe(false);
  });
});

describe('useFlash: kleine Bestätigung am Element', () => {
  it('zeigt den Schlüssel für die Dauer, ein neuer Aufruf startet die Zeit neu', () => {
    const { result } = renderHook(() => useFlash(2000));
    expect(result.current.active).toBeNull();
    act(() => result.current.flash('P01-v2'));
    expect(result.current.active).toBe('P01-v2');
    act(() => vi.advanceTimersByTime(1500));
    act(() => result.current.flash('P02-v2'));
    act(() => vi.advanceTimersByTime(1500));
    expect(result.current.active).toBe('P02-v2');
    act(() => vi.advanceTimersByTime(500));
    expect(result.current.active).toBeNull();
  });
});
