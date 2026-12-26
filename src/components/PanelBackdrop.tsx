import { BlurTargetView, BlurView } from "expo-blur";
import {
  createContext,
  createRef,
  type ComponentRef,
  type PropsWithChildren,
  type RefObject,
  useContext,
  useEffect,
  useRef,
} from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

export type BlurTarget = RefObject<ComponentRef<typeof View> | null>;
const TargetsContext = createContext<Map<string, BlurTarget> | null>(null);
const BackgroundContext = createContext<BlurTarget | undefined>(undefined);

export function PanelBackdropProvider({ children }: PropsWithChildren) {
  const targets = useRef(new Map<string, BlurTarget>()).current;
  return (
    <TargetsContext.Provider value={targets}>
      {children}
    </TargetsContext.Provider>
  );
}

export function PanelScreen({
  screenKey,
  previousScreenKey,
  children,
}: PropsWithChildren<{ screenKey: string; previousScreenKey?: string }>) {
  const targets = useContext(TargetsContext);
  if (!targets) throw new Error("PanelScreen requires PanelBackdropProvider");
  // Each panel samples the preceding screen, never its own content.
  const target = getTarget(targets, screenKey);
  const background = previousScreenKey
    ? getTarget(targets, previousScreenKey)
    : undefined;

  useEffect(() => {
    targets.set(screenKey, target);
    return () => {
      targets.delete(screenKey);
    };
  }, [screenKey, target, targets]);

  return (
    <BackgroundContext.Provider value={background}>
      <BlurTargetView ref={target} style={styles.screen}>
        {children}
      </BlurTargetView>
    </BackgroundContext.Provider>
  );
}

function getTarget(targets: Map<string, BlurTarget>, key: string): BlurTarget {
  let target = targets.get(key);
  if (!target) {
    target = createRef<ComponentRef<typeof View>>();
    targets.set(key, target);
  }
  return target;
}

export function PanelBackdrop({
  target,
  onClose,
  accessibilityLabel,
}: {
  target?: BlurTarget;
  onClose?: () => void;
  accessibilityLabel?: string;
}) {
  const background = useContext(BackgroundContext);
  const { isDark } = useTheme();
  return (
    <View style={StyleSheet.absoluteFill}>
      <BlurView
        pointerEvents="none"
        blurTarget={target ?? background}
        blurMethod="dimezisBlurView"
        intensity={45}
        tint={isDark ? "dark" : "light"}
        style={StyleSheet.absoluteFill}
      />
      <Pressable
        accessible={!!accessibilityLabel}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        onPress={onClose}
        style={[StyleSheet.absoluteFill, styles.dimming]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  dimming: { backgroundColor: "rgba(0,0,0,0.12)" },
});
