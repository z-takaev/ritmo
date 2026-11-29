import { createContext, type PropsWithChildren, useContext } from 'react';
import { useColorScheme } from 'react-native';

import { palettes, type ThemeColors } from './tokens';

type AppTheme = { colors: ThemeColors; isDark: boolean };
const ThemeContext = createContext<AppTheme | null>(null);

export function ThemeProvider({ children, scheme }: PropsWithChildren<{ scheme?: 'light' | 'dark' }>) {
  const systemScheme = useColorScheme();
  const isDark = (scheme ?? systemScheme) === 'dark';
  return (
    <ThemeContext.Provider
      value={{ colors: isDark ? palettes.dark : palettes.light, isDark }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): AppTheme {
  const theme = useContext(ThemeContext);
  if (!theme) throw new Error('Тема приложения недоступна.');
  return theme;
}
