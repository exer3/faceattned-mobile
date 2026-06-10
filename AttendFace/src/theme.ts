export const theme = {
  colors: {
    bg: '#0f1221',
    surface: '#1b1f33',
    surfaceAlt: '#252a43',
    primary: '#5b8cff',
    primaryText: '#ffffff',
    text: '#f2f4ff',
    textMuted: '#9aa3c7',
    success: '#2fbf71',
    danger: '#ff5d6c',
    warning: '#ffb454',
    border: '#2e3450',
  },
  spacing: (n: number) => n * 8,
  radius: 14,
} as const;
