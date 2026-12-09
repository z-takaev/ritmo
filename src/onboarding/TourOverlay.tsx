import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentRef,
  type RefObject,
} from "react";
import {
  AccessibilityInfo,
  BackHandler,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BlurTargetView } from "expo-blur";
import { PanelBackdrop } from "../components/PanelBackdrop";
import { Button, ui } from "../components/ui";
import {
  spotlightFrame,
  tooltipPlacement,
  type LayoutRect,
  type SpotlightRect,
} from "../components/spotlightLayout";
import { useTheme } from "../theme/ThemeProvider";
import type { TourAnchor } from "./TourContext";
import { tourSteps, type TourTargetId } from "./steps";

function measure(
  ref: RefObject<ComponentRef<typeof View> | null>,
): Promise<LayoutRect | null> {
  return new Promise((resolve) => {
    const node = ref.current;
    if (!node) {
      resolve(null);
      return;
    }
    const timeout = setTimeout(() => resolve(null), 200);
    node.measureInWindow((x, y, width, height) => {
      clearTimeout(timeout);
      resolve({ x, y, width, height });
    });
  });
}
function sameFrame(a: SpotlightRect | null, b: SpotlightRect) {
  return (
    a !== null &&
    Math.abs(a.x - b.x) < 0.5 &&
    Math.abs(a.y - b.y) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
}

export function TourOverlay({
  step,
  root,
  background,
  anchors,
  layoutRevision,
  initialSize,
  active,
  busy,
  error,
  onBack,
  onNext,
  onSkip,
}: {
  step: number;
  root: RefObject<ComponentRef<typeof View> | null>;
  background: RefObject<ComponentRef<typeof BlurTargetView> | null>;
  anchors: Map<TourTargetId, TourAnchor>;
  layoutRevision: number;
  initialSize: { width: number; height: number };
  active: boolean;
  busy: boolean;
  error: string | null;
  onBack: () => void;
  onNext: () => void;
  onSkip: () => void;
}) {
  const { colors } = useTheme();
  const window = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [size, setSize] = useState(initialSize);
  const [frame, setFrame] = useState<SpotlightRect | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [cardHeight, setCardHeight] = useState(0);
  const viewport = {
    x: 16,
    y: insets.top + 8,
    width: Math.max(1, size.width - 32),
    height: Math.max(1, size.height - insets.top - insets.bottom - 16),
  };
  const currentStep = tourSteps[step];
  useLayoutEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    let previous: SpotlightRect | null = null;
    let attempts = 0;
    setFrame(null);
    setUnavailable(false);
    if (!active) return;
    const poll = async () => {
      const anchor = anchors.get(currentStep.target);
      const [container, target] = await Promise.all([
        measure(root),
        anchor?.focused() ? measure(anchor.ref) : Promise.resolve(null),
      ]);
      if (cancelled) return;
      if (container && container.width > 0 && container.height > 0) {
        setSize((current) =>
          current.width === container.width &&
          current.height === container.height
            ? current
            : { width: container.width, height: container.height },
        );
        const bounds = {
          x: 0,
          y: 0,
          width: container.width,
          height: container.height,
        };
        const measured = target
          ? spotlightFrame(
              {
                ...target,
                x: target.x - container.x,
                y: target.y - container.y,
              },
              bounds,
            )
          : null;
        if (measured && sameFrame(previous, measured)) {
          setFrame((current) =>
            sameFrame(current, measured) ? current : measured,
          );
          setUnavailable(false);
        } else {
          // Не оставляем вырез на старом месте при прокрутке, повороте или переходе.
          setFrame(null);
        }
        previous = measured;
      }
      attempts += 1;
      if (attempts >= 20 && !previous) setUnavailable(true);
      timer = setTimeout(() => void poll(), 100);
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    active,
    anchors,
    currentStep.target,
    root,
    layoutRevision,
    window.width,
    window.height,
    window.fontScale,
    insets.top,
    insets.bottom,
  ]);
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (!busy) {
          if (step > 0) onBack();
          else onSkip();
        }
        return true;
      },
    );
    return () => subscription.remove();
  }, [busy, onBack, onSkip, step]);
  const announced = useRef(false);
  useEffect(() => {
    if (frame && !announced.current) {
      announced.current = true;
      AccessibilityInfo.announceForAccessibility(
        `Шаг ${step + 1} из ${tourSteps.length}. ${currentStep.title}. ${currentStep.description}`,
      );
    }
  }, [currentStep, frame, step]);
  const ready = frame !== null;
  const placement = tooltipPlacement(frame, viewport, cardHeight || 240);
  const showDescription = ready || unavailable;
  return (
    <View style={styles.overlay} accessibilityViewIsModal testID="guided-tour">
      <PanelBackdrop target={background} spotlight={frame} viewport={size} />
      {frame && (
        <View
          pointerEvents="none"
          testID="tour-spotlight"
          style={[
            styles.spotlight,
            {
              left: frame.x,
              top: frame.y,
              width: frame.width,
              height: frame.height,
              borderRadius: frame.radius,
              borderColor: colors.accent,
            },
          ]}
        />
      )}
      <View
        testID="tour-tooltip"
        pointerEvents={showDescription ? "auto" : "none"}
        aria-hidden={!showDescription}
        style={[
          styles.card,
          {
            left: placement.x,
            top: placement.y,
            width: placement.width,
            maxHeight: Math.max(48, placement.maxHeight),
            backgroundColor: colors.surface,
            borderColor: colors.border,
            opacity: showDescription && cardHeight > 0 ? 1 : 0,
          },
        ]}
      >
        <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
          <View
            onLayout={({ nativeEvent }) =>
              setCardHeight(nativeEvent.layout.height + 2)
            }
            style={styles.content}
          >
            <Text style={[ui.caption, { color: colors.secondary }]}>
              Шаг {step + 1} из {tourSteps.length}
            </Text>
            <Text
              accessibilityRole="header"
              style={[ui.sectionTitle, { color: colors.text }]}
            >
              {currentStep.title}
            </Text>
            <Text style={[ui.body, { color: colors.secondary }]}>
              {currentStep.description}
            </Text>
            {unavailable && !ready && (
              <Text
                accessibilityRole="alert"
                style={[ui.caption, { color: colors.secondary }]}
              >
                Элемент пока не виден. Можно перейти дальше или повторить этот
                шаг кнопкой «Назад».
              </Text>
            )}
            {error && (
              <Text
                accessibilityRole="alert"
                style={[ui.caption, { color: colors.danger }]}
              >
                {error}
              </Text>
            )}
            <View style={styles.actions}>
              {step > 0 && (
                <Button label="Назад" disabled={busy} onPress={onBack} />
              )}
              <Button
                label={
                  busy
                    ? "Сохранение…"
                    : step === tourSteps.length - 1
                      ? "Начать пользоваться"
                      : "Далее"
                }
                disabled={busy || !showDescription}
                tone="primary"
                onPress={onNext}
              />
            </View>
            <Button
              label="Пропустить"
              tone="plain"
              disabled={busy}
              onPress={onSkip}
            />
          </View>
        </ScrollView>
      </View>
      {!showDescription && (
        <View
          style={[
            styles.loading,
            { top: viewport.y + viewport.height / 2 - 60 },
          ]}
        >
          <Text
            accessibilityLiveRegion="polite"
            style={[ui.body, { color: "#FFFFFF", textAlign: "center" }]}
          >
            Открываем раздел…
          </Text>
          <Button label="Пропустить" disabled={busy} onPress={onSkip} />
        </View>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  overlay: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 1000,
    elevation: 30,
  },
  spotlight: { position: "absolute", borderWidth: 2 },
  card: {
    position: "absolute",
    borderWidth: 1,
    borderRadius: 16,
    overflow: "hidden",
    elevation: 8,
  },
  content: { padding: 16, gap: 12 },
  loading: {
    position: "absolute",
    alignSelf: "center",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    backgroundColor: "rgba(0,0,0,0.65)",
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 8,
  },
});
