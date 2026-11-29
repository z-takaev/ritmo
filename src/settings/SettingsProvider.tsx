import { StartupScreen } from "../components/AppBoundary";
import { hideStartupSplash } from "../components/startup";
import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Content, LoadState, Screen } from "../components/ui";
import { ThemeProvider } from "../theme/ThemeProvider";
import { SettingsRepository, type ThemePreference } from "./repository";
const Context = createContext<{
  theme: ThemePreference;
  saveTheme: (theme: ThemePreference) => Promise<void>;
} | null>(null);
export function SettingsProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const repository = useMemo(
    () => new SettingsRepository(database),
    [database],
  );
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      setTheme(await repository.theme());
      setError(null);
    } catch {
      setError("Не удалось загрузить настройки.");
    } finally {
      setLoading(false);
    }
  }, [repository]);
  useEffect(() => {
    void reload();
  }, [reload]);
  useEffect(() => {
    if (error) hideStartupSplash();
  }, [error]);
  if (loading) return <StartupScreen />;
  if (error)
    return (
      <Screen>
        <Content>
          <LoadState
            loading={loading}
            error={error}
            retry={() => void reload()}
          />
        </Content>
      </Screen>
    );
  return (
    <Context.Provider
      value={{
        theme,
        saveTheme: async (value) => {
          await repository.saveTheme(value);
          setTheme(value);
        },
      }}
    >
      <ThemeProvider scheme={theme === "system" ? undefined : theme}>
        {children}
      </ThemeProvider>
    </Context.Provider>
  );
}
export function useSettings() {
  const context = useContext(Context);
  if (!context) throw new Error("Настройки недоступны.");
  return context;
}
