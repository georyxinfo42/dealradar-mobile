/** Shared design tokens for the deal finder UI. */
export const colors = {
  background: '#F4F1EA',
  surface: '#FFFFFF',
  surfaceMuted: '#EDE8DD',
  ink: '#1D2A2E',
  inkMuted: '#5E6B6E',
  inkFaint: '#8E989A',
  border: '#DDD6C8',
  primary: '#0F5C5A',
  primaryPressed: '#0A4543',
  onPrimary: '#FFFFFF',
  accent: '#E36B3A',
  accentSoft: '#FBE3D7',
  warning: '#9A5B00',
  warningSoft: '#FCEFD6',
  danger: '#B3261E',
  backdrop: 'rgba(16, 24, 26, 0.45)',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 18, pill: 999 } as const;

/** Minimum touch target size recommended by Apple and Google. */
export const TOUCH_TARGET = 44;
