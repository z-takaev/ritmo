import { useFocusEffect } from "@react-navigation/native";
import {
  createContext,
  type ComponentRef,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AppState, View, type ViewStyle } from "react-native";
import { useNewYear } from "./NewYear";
import { ShakeSensor } from "./ShakeSensor";
import { FallingSnow, type SnowOrigin } from "./FallingSnow";

type SnowView = ComponentRef<typeof View>;
type Patch = { view: SnowView; variant: "level" | "coins" | "button" };
type Register = (patch: Patch) => () => void;

const SnowContext = createContext<Register | null>(null);

export function SnowPatch({
  children,
  variant,
  style,
}: PropsWithChildren<{ variant: Patch["variant"]; style: ViewStyle }>) {
  const view = useRef<SnowView>(null);
  const register = useContext(SnowContext);
  useFocusEffect(
    useCallback(() => {
      if (register && view.current)
        return register({ view: view.current, variant });
    }, [register, variant]),
  );
  if (!register) return null;
  return (
    <View
      ref={view}
      collapsable={false}
      style={style}
      pointerEvents="none"
      aria-hidden
    >
      {children}
    </View>
  );
}

export function SnowSession({ children }: PropsWithChildren) {
  const enabled = useNewYear();
  const root = useRef<SnowView>(null);
  const patches = useRef(new Set<Patch>()).current;
  const [hasPatches, setHasPatches] = useState(false);
  const [active, setActive] = useState(AppState.currentState !== "background");
  const [dismissed, setDismissed] = useState(false);
  const [origins, setOrigins] = useState<SnowOrigin[]>([]);
  const finish = useCallback(
    () => setOrigins((current) => (current.length ? [] : current)),
    [],
  );
  const register = useCallback(
    (patch: Patch) => {
      patches.add(patch);
      setHasPatches(true);
      return () => {
        patches.delete(patch);
        setHasPatches(patches.size > 0);
      };
    },
    [patches],
  );

  useEffect(() => {
    let background = AppState.currentState === "background";
    const subscription = AppState.addEventListener("change", (state) => {
      setActive(state === "active");
      if (state === "background") background = true;
      if (state === "active" && background) {
        background = false;
        setDismissed(false);
      }
    });
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (!active || !enabled) finish();
  }, [active, enabled, finish]);

  const shake = useCallback(() => {
    if (!root.current || !patches.size || AppState.currentState !== "active")
      return;
    const frame = root.current.getBoundingClientRect();
    const sources: SnowOrigin[] = [];
    for (const { view, variant } of patches) {
      const rect = view.getBoundingClientRect();
      if (!rect.width || !rect.height) continue;
      // Координаты снежных шапок внутри SVG, без прозрачных полей.
      const start = variant === "coins" ? 0.22 : 0;
      const end = variant === "level" ? 0.68 : 1;
      sources.push({
        x: rect.left - frame.left + rect.width * start,
        y: rect.top - frame.top + rect.height / 2,
        width: rect.width * (end - start),
      });
    }
    if (!sources.length) return;
    setDismissed(true);
    setOrigins(sources);
  }, [patches]);

  return (
    <SnowContext.Provider value={enabled && !dismissed ? register : null}>
      <View ref={root} collapsable={false} style={{ flex: 1 }}>
        {children}
        {enabled && active && hasPatches && !dismissed && (
          <ShakeSensor onShake={shake} />
        )}
        {enabled && active && origins.length > 0 && (
          <FallingSnow origins={origins} onFinish={finish} />
        )}
      </View>
    </SnowContext.Provider>
  );
}
