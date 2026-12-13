/** Shared design tokens: cool neutral fintech palette with one electric accent. */
export const colors = {
  background: '#F4F5F7',
  surface: '#FFFFFF',
  surfaceMuted: '#ECEEF2',
  ink: '#0E1525',
  inkMuted: '#5A6375',
  inkFaint: '#9AA1AF',
  border: '#E2E5EB',
  primary: '#2B44E0',
  primaryPressed: '#2136B8',
  primarySoft: '#E8EBFD',
  onPrimary: '#FFFFFF',
  accent: '#F0506E',
  accentSoft: '#FDE7EB',
  success: '#0B8A5F',
  successSoft: '#DFF5EC',
  warning: '#A35A00',
  warningSoft: '#FDF0DA',
  danger: '#C62828',
  backdrop: 'rgba(10, 16, 30, 0.5)',
  /** Cost breakdown segments: flight, stay, local spend. */
  costFlight: '#2B44E0',
  costStay: '#7C8CF4',
  costLocal: '#C3CBFA',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 20, pill: 999 } as const;

/** Minimum touch target size recommended by Apple and Google. */
export const TOUCH_TARGET = 44;
