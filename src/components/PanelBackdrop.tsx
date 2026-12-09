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
import Svg, { Path } from "react-native-svg";
import { spotlightPath, type SpotlightRect } from "./spotlightLayout";

import { useTheme } from "../theme/ThemeProvider";

type BlurTarget = RefObject<ComponentRef<typeof View> | null>;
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
  spotlight,
  viewport,
}: {
  target?: BlurTarget;
  onClose?: () => void;
  accessibilityLabel?: string;
  spotlight?: SpotlightRect | null;
  viewport?: { width: number; height: number };
}) {
  const background = useContext(BackgroundContext);
  const { isDark } = useTheme();
  const intensity = spotlight === undefined ? 45 : 12;
  if (spotlight !== undefined && viewport) {
    const { width, height } = viewport;
    const areas = spotlight
      ? [
          { left: 0, top: 0, width, height: spotlight.y },
          {
            left: 0,
            top: spotlight.y + spotlight.height,
            width,
            height: height - spotlight.y - spotlight.height,
          },
          {
            left: 0,
            top: spotlight.y,
            width: spotlight.x,
            height: spotlight.height,
          },
          {
            left: spotlight.x + spotlight.width,
            top: spotlight.y,
            width: width - spotlight.x - spotlight.width,
            height: spotlight.height,
          },
        ]
      : [{ left: 0, top: 0, width, height }];
    return (
      <View style={StyleSheet.absoluteFill}>
        {areas
          .filter((area) => area.width > 0 && area.height > 0)
          .map((area, index) => (
            <View
              key={index}
              pointerEvents="none"
              style={[area, { position: "absolute", overflow: "hidden" }]}
            >
              <BlurView
                pointerEvents="none"
                blurTarget={target ?? background}
                blurMethod="dimezisBlurView"
                intensity={intensity}
                tint={isDark ? "dark" : "light"}
                style={StyleSheet.absoluteFill}
              />
            </View>
          ))}
        <Svg
          pointerEvents="none"
          width={width}
          height={height}
          style={StyleSheet.absoluteFill}
        >
          <Path
            d={spotlightPath(width, height, spotlight)}
            fill="rgba(0,0,0,0.46)"
            fillRule="evenodd"
          />
        </Svg>
        <Pressable
          accessible={false}
          onPress={onClose}
          style={StyleSheet.absoluteFill}
        />
      </View>
    );
  }
  return (
    <View style={StyleSheet.absoluteFill}>
      <BlurView
        pointerEvents="none"
        blurTarget={target ?? background}
        blurMethod="dimezisBlurView"
        intensity={intensity}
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
