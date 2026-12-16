import { useSQLiteContext } from "expo-sqlite";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { StartupScreen } from "../components/AppBoundary";
import { hideStartupSplash } from "../components/startup";
import { Content, LoadState, Screen } from "../components/ui";
import { initialOnboardingState, type OnboardingState } from "./model";
import { OnboardingRepository } from "./repository";
import type { EntrySection } from "./steps";

type OnboardingContext = {
  state: OnboardingState;
  finish: () => Promise<void>;
  seenSections: EntrySection[];
  finishSection: (section: EntrySection) => Promise<void>;
};
const Context = createContext<OnboardingContext | null>(null);

// Приостановка тура не меняет статус знакомства и просмотренные разделы.
export const onboardingEnabled = false;
export function OnboardingProvider({ children }: PropsWithChildren) {
  return onboardingEnabled ? (
    <ActiveOnboardingProvider>{children}</ActiveOnboardingProvider>
  ) : (
    <>{children}</>
  );
}
function ActiveOnboardingProvider({ children }: PropsWithChildren) {
  const database = useSQLiteContext();
  const repository = useMemo(
    () => new OnboardingRepository(database),
    [database],
  );
  const [state, setState] = useState(initialOnboardingState(false));
  const [loading, setLoading] = useState(true);
  const [seenSections, setSeenSections] = useState<EntrySection[]>([]);
  const [error, setError] = useState<string | null>(null);
  const active = useRef(true);
  const reload = useCallback(async () => {
    try {
      const [saved, sections] = await Promise.all([
        repository.load(),
        repository.seenSections(),
      ]);
      if (active.current) {
        setState(saved);
        setSeenSections(sections);
        setError(null);
      }
    } catch {
      if (active.current)
        setError("Не удалось загрузить знакомство с приложением.");
    } finally {
      if (active.current) setLoading(false);
    }
  }, [repository]);
  useEffect(() => {
    active.current = true;
    void reload();
    return () => {
      active.current = false;
    };
  }, [reload]);
  useEffect(() => {
    if (error) hideStartupSplash();
  }, [error]);
  const finish = useCallback(async () => {
    const saved = await repository.finish();
    if (active.current) setState(saved);
  }, [repository]);
  const finishSection = useCallback(
    async (section: EntrySection) => {
      const sections = await repository.finishSection(section);
      if (active.current) setSeenSections(sections);
    },
    [repository],
  );
  const value = useMemo(
    () => ({ state, finish, seenSections, finishSection }),
    [state, finish, seenSections, finishSection],
  );
  if (loading) return <StartupScreen />;
  if (error)
    return (
      <Screen>
        <Content>
          <LoadState
            loading={false}
            error={error}
            retry={() => void reload()}
          />
        </Content>
      </Screen>
    );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useOnboarding() {
  const value = useContext(Context);
  if (!value) throw new Error("Знакомство с приложением недоступно.");
  return value;
}
