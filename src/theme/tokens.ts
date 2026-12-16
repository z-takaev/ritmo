export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;
export const radius = { sm: 12, md: 16, lg: 20, xl: 24 } as const;

const light = {
  background: "#F6F8FC",
  surface: "#FFFFFF",
  text: "#192335",
  secondary: "#616D80",
  accent: "#4778D9",
  accentText: "#315EB4",
  accentSurface: "#EAF0FC",
  notificationBadge: "#C96550",
  border: "#E1E4EA",
  goalActionBackground: "#F0E4CA",
  goalActionText: "#70551F",
  danger: "#B42318",
  deleteBackground: "#B84343",
  dangerSurface: "#FEECEB",
  difficultyMedium: "#8A6500",
  coin: "#A87716",
  matrixDo: "#B84343",
  matrixPlan: "#8A6500",
  matrixDelegate: "#315EB4",
  matrixReview: "#20745A",
};

export type ThemeColors = { [Key in keyof typeof light]: string };

const dark: ThemeColors = {
  background: "#101A2B",
  surface: "#182439",
  text: "#EDF2FA",
  secondary: "#A1AFC4",
  accent: "#7FA7FF",
  accentText: "#A8C3FF",
  accentSurface: "#243A5C",
  notificationBadge: "#F0A08C",
  border: "#293A53",
  goalActionBackground: "#4A3D25",
  goalActionText: "#EBD3A1",
  danger: "#FFACA5",
  deleteBackground: "#A33E49",
  dangerSurface: "#492B2C",
  difficultyMedium: "#F3D36C",
  coin: "#E8B84E",
  matrixDo: "#FFACA5",
  matrixPlan: "#F3D36C",
  matrixDelegate: "#A8C3FF",
  matrixReview: "#70C6AA",
};

export const palettes = { light, dark };

export const control = {
  touch: 48,
  compact: 38,
  button: 34,
  icon: 20,
  radius: 10,
  rowRadius: 14,
} as const;

export const typography = {
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  section: { fontSize: 17, lineHeight: 23, fontWeight: "600" },
  body: { fontSize: 16, lineHeight: 24 },
  field: { fontSize: 16, lineHeight: 22 },
  caption: { fontSize: 14, lineHeight: 20 },
  control: { fontSize: 14, lineHeight: 20, fontWeight: "500" },
  chip: { fontSize: 13, lineHeight: 19, fontWeight: "500" },
} as const;
