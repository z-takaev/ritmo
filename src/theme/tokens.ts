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
  border: "#E1E4EA",
  danger: "#B42318",
  deleteBackground: "#B84343",
  dangerSurface: "#FEECEB",
  difficultyMedium: "#8A6500",
  coin: "#A87716",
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
  border: "#293A53",
  danger: "#FFACA5",
  deleteBackground: "#A33E49",
  dangerSurface: "#492B2C",
  difficultyMedium: "#F3D36C",
  coin: "#E8B84E",
};

export const palettes = { light, dark };
