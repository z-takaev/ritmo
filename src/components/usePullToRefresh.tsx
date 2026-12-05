import { useRef, useState } from "react";
import { Alert, RefreshControl } from "react-native";
import { useTheme } from "../theme/ThemeProvider";

export function usePullToRefresh(
  reload?: () => Promise<void>,
  disabled = false,
) {
  const { colors } = useTheme();
  const [refreshing, setRefreshing] = useState(false);
  const lock = useRef(false);
  const refresh = async () => {
    if (!reload || disabled || lock.current) return;
    lock.current = true;
    setRefreshing(true);
    try {
      await Promise.all([
        reload(),
        new Promise<void>((resolve) => setTimeout(resolve, 600)),
      ]);
    } catch (error) {
      Alert.alert(
        "Не удалось обновить",
        error instanceof Error ? error.message : "Повторите попытку.",
      );
    } finally {
      lock.current = false;
      setRefreshing(false);
    }
  };
  return reload ? (
    <RefreshControl
      accessibilityLabel={
        refreshing ? "Обновление данных" : "Потяните вниз, чтобы обновить"
      }
      refreshing={refreshing}
      enabled={!disabled}
      onRefresh={() => void refresh()}
      colors={[colors.accentText]}
      tintColor={colors.accentText}
      progressBackgroundColor={colors.surface}
      title="Обновление…"
      titleColor={colors.secondary}
    />
  ) : undefined;
}
