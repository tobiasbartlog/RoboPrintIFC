import type { ReactNode } from 'react';

/**
 * Schlichte Strich-Icons (24er Raster, `currentColor`), damit keine Icon-Bibliothek nötig ist.
 * Icons sind Schmuck neben Text oder tragen ein `aria-label` am Knopf; sie selbst sind `aria-hidden`.
 */
export interface IconProps {
  size?: number;
}

export function Svg({ size = 18, strokeWidth = 1.75, children }: { size?: number; strokeWidth?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0, display: 'block' }}
    >
      {children}
    </svg>
  );
}

export function CheckIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2.5}>
      <path d="M5 12l5 5l10 -10" />
    </Svg>
  );
}

export function WarningIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M12 9v4" />
      <path d="M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0z" />
      <path d="M12 16h.01" />
    </Svg>
  );
}

export function XIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2.25}>
      <path d="M18 6l-12 12" />
      <path d="M6 6l12 12" />
    </Svg>
  );
}

export function MoonIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M12 3c.132 0 .263 0 .393 0a7.5 7.5 0 0 0 7.92 12.446a9 9 0 1 1 -8.313 -12.454z" />
    </Svg>
  );
}

export function SunIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4 -1.4M17.7 6.3l1.4 -1.4" />
    </Svg>
  );
}

export function PlayIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M7 4v16l13 -8z" fill="currentColor" />
    </Svg>
  );
}

export function PauseIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" />
      <rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" />
    </Svg>
  );
}

/** Zum Anfang: Strich und Dreieck nach links. */
export function SkipBackIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M6 5v14" />
      <path d="M19 5v14l-10 -7z" fill="currentColor" />
    </Svg>
  );
}

/** Zum Ende: Dreieck nach rechts und Strich. */
export function SkipForwardIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M18 5v14" />
      <path d="M5 5v14l10 -7z" fill="currentColor" />
    </Svg>
  );
}

/** Zurücksetzen / Rückgängig: Pfeil gegen den Uhrzeigersinn. */
export function ResetIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M4 12a8 8 0 1 0 2.5 -5.8" />
      <path d="M4 4v4h4" />
    </Svg>
  );
}

export function SearchIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M20 20l-4.8 -4.8" />
    </Svg>
  );
}

const CHEVRON_ROTATION = { right: 0, down: 90, left: 180, up: 270 } as const;

export function ChevronIcon({ size = 16, direction = 'right' }: IconProps & { direction?: keyof typeof CHEVRON_ROTATION }) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M9 6l6 6l-6 6" transform={`rotate(${CHEVRON_ROTATION[direction]} 12 12)`} />
    </Svg>
  );
}

export function ArrowRightIcon({ size = 18 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M5 12h14" />
      <path d="M13 18l6 -6" />
      <path d="M13 6l6 6" />
    </Svg>
  );
}

export function ArrowLeftIcon({ size = 14 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M5 12h14" />
      <path d="M5 12l6 6" />
      <path d="M5 12l6 -6" />
    </Svg>
  );
}

export function DownloadIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2" />
      <path d="M7 11l5 5l5 -5" />
      <path d="M12 4v12" />
    </Svg>
  );
}

export function CopyIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="8" y="8" width="12" height="12" rx="2" />
      <path d="M16 8v-2a2 2 0 0 0 -2 -2h-8a2 2 0 0 0 -2 2v8a2 2 0 0 0 2 2h2" />
    </Svg>
  );
}

export function ExternalIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6" />
      <path d="M11 13l9 -9" />
      <path d="M15 4h5v5" />
    </Svg>
  );
}

/** Musterwerkstatt: Feld mit Welle. */
export function PatternIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M4 4h16v16h-16z" />
      <path d="M4 12c3 -5 5 -5 8 0s5 5 8 0" />
    </Svg>
  );
}

/** Legendenmarken der Mustervorschau: Start (Kreis), Ende (Quadrat), Druckrichtung (Pfeil). */
export function StartMarkIcon({ size = 12 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2.5}>
      <circle cx="12" cy="12" r="7" />
    </Svg>
  );
}

export function EndMarkIcon({ size = 12 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2.5}>
      <rect x="5" y="5" width="14" height="14" />
    </Svg>
  );
}

/** Hinweis: Kreis mit „i“. */
export function InfoIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8h.01" />
      <path d="M11 12h1v4h1" />
    </Svg>
  );
}

/** Fehler: Kreis mit Ausrufezeichen. */
export function AlertIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4" />
      <path d="M12 16h.01" />
    </Svg>
  );
}

/** Veraltet / neu prüfen: zwei Pfeile im Kreis. */
export function RefreshIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4" />
      <path d="M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4" />
    </Svg>
  );
}

/** Rechenkern (Server): zwei Einschübe. */
export function ServerIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <rect x="3" y="4" width="18" height="8" rx="3" />
      <rect x="3" y="12" width="18" height="8" rx="3" />
      <path d="M7 8h.01" />
      <path d="M7 16h.01" />
    </Svg>
  );
}

/** Leerzustand: Würfel (Modul). */
export function CubeIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={1.8}>
      <path d="M12 3l8 4.5v9l-8 4.5l-8 -4.5v-9z" />
      <path d="M12 12l8 -4.5" />
      <path d="M12 12v9" />
      <path d="M12 12l-8 -4.5" />
    </Svg>
  );
}

/** Gesperrt: Vorhängeschloss. */
export function LockIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11v-4a4 4 0 1 1 8 0v4" />
    </Svg>
  );
}

export function KeyboardIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M2 8a2 2 0 0 1 2 -2h16a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-16a2 2 0 0 1 -2 -2z" />
      <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M6 14h.01M18 14h.01M10 14h4" />
    </Svg>
  );
}

/** Vorschau: Auge. */
export function EyeIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size} strokeWidth={2}>
      <path d="M10 12a2 2 0 1 0 4 0a2 2 0 0 0 -4 0" />
      <path d="M21 12c-2.4 4 -5.4 6 -9 6c-3.6 0 -6.6 -2 -9 -6c2.4 -4 5.4 -6 9 -6c3.6 0 6.6 2 9 6" />
    </Svg>
  );
}

/** Programm (Datei mit Codezeilen). */
export function FileCodeIcon({ size = 16 }: IconProps) {
  return (
    <Svg size={size}>
      <path d="M14 3v4a1 1 0 0 0 1 1h4" />
      <path d="M17 21h-10a2 2 0 0 1 -2 -2v-14a2 2 0 0 1 2 -2h7l5 5v11a2 2 0 0 1 -2 2z" />
      <path d="M10 13l-1 2l1 2" />
      <path d="M14 13l1 2l-1 2" />
    </Svg>
  );
}
