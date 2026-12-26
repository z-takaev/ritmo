import type { CompletionSoundId, RewardSoundId } from "../audio/model";
import {
  defaultSideMenu,
  type SideMenuRouteName,
  defaultBottomTabs,
  type MainRouteName,
} from "../navigation/items";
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
import { NewYearContext } from "../newYear/NewYear";
import { newYearSeason } from "../newYear/model";
import { useToday } from "../tasks/useToday";
import {
  SettingsRepository,
  type ThemePreference,
  type AddMode,
} from "./repository";
const Context = createContext<{
  rewardSound: RewardSoundId;
  saveRewardSound: (value: RewardSoundId) => Promise<void>;
  completionSound: CompletionSoundId;
  saveCompletionSound: (value: CompletionSoundId) => Promise<void>;
  theme: ThemePreference;
  addMode: AddMode;
  saveAddMode: (value: AddMode) => Promise<void>;
  sideMenu: SideMenuRouteName[];
  saveSideMenu: (value: SideMenuRouteName[]) => Promise<void>;
  bottomTabs: MainRouteName[];
  saveBottomTabs: (value: MainRouteName[]) => Promise<void>;
  saveTheme: (theme: ThemePreference) => Promise<void>;
} | null>(null);
export function SettingsProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const repository = useMemo(
    () => new SettingsRepository(database),
    [database],
  );
  const [rewardSound, setRewardSound] = useState<RewardSoundId>("purchase");
  const [completionSound, setCompletionSound] =
    useState<CompletionSoundId>("classic");
  const [addMode, setAddMode] = useState<AddMode>("standard");
  const [theme, setTheme] = useState<ThemePreference>("system");
  const [newYear, setNewYear] = useState(true);
  const season = newYearSeason(useToday());
  const seasonalSettings = useMemo(
    () =>
      season !== null
        ? {
            enabled: newYear,
            save: async (enabled: boolean) => {
              await repository.saveNewYear(season, enabled);
              setNewYear(enabled);
            },
          }
        : null,
    [season, newYear, repository],
  );
  const [bottomTabs, setBottomTabs] =
    useState<MainRouteName[]>(defaultBottomTabs);
  const [sideMenu, setSideMenu] =
    useState<SideMenuRouteName[]>(defaultSideMenu);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(async () => {
    try {
      const [
        savedTheme,
        savedTabs,
        savedAddMode,
        savedSideMenu,
        savedSound,
        savedRewardSound,
        savedNewYear,
      ] = await Promise.all([
        repository.theme(),
        repository.bottomTabs(),
        repository.addMode(),
        repository.sideMenu(),
        repository.completionSound(),
        repository.rewardSound(),
        season === null ? true : repository.newYearEnabled(season),
      ]);
      setNewYear(savedNewYear);
      setRewardSound(savedRewardSound);
      setCompletionSound(savedSound);
      setSideMenu(savedSideMenu);
      setTheme(savedTheme);
      setAddMode(savedAddMode);
      setBottomTabs(savedTabs);
      setError(null);
    } catch {
      setError("Не удалось загрузить настройки.");
    } finally {
      setLoading(false);
    }
  }, [repository, season]);
  useEffect(() => {
    void reload();
  }, [reload]);
  useEffect(() => {
    if (error) hideStartupSplash();
  }, [error]);
  if (loading) return null;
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
        rewardSound,
        saveRewardSound: async (value) => {
          await repository.saveRewardSound(value);
          setRewardSound(value);
        },
        completionSound,
        saveCompletionSound: async (value) => {
          await repository.saveCompletionSound(value);
          setCompletionSound(value);
        },
        addMode,
        saveAddMode: async (value) => {
          await repository.saveAddMode(value);
          setAddMode(value);
        },
        sideMenu,
        saveSideMenu: async (value) => {
          await repository.saveSideMenu(value);
          setSideMenu(value);
        },
        bottomTabs,
        saveBottomTabs: async (value) => {
          await repository.saveBottomTabs(value);
          setBottomTabs(value);
        },
        saveTheme: async (value) => {
          await repository.saveTheme(value);
          setTheme(value);
        },
      }}
    >
      <ThemeProvider scheme={theme === "system" ? undefined : theme}>
        <NewYearContext.Provider value={seasonalSettings}>
          {children}
        </NewYearContext.Provider>
      </ThemeProvider>
    </Context.Provider>
  );
}
export function useSettings() {
  const context = useContext(Context);
  if (!context) throw new Error("Настройки недоступны.");
  return context;
}

export const SettingsScope = Context.Provider;
