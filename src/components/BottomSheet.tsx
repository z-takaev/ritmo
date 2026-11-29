import type { PropsWithChildren } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useTheme } from "../theme/ThemeProvider";
import { AppIcon } from "./AppIcon";

export function BottomSheet({
  title,
  onClose,
  disabled,
  expanded,
  onToggle,
  children,
}: PropsWithChildren<{
  title: string;
  onClose: () => void;
  disabled?: boolean;
  expanded?: boolean;
  onToggle?: () => void;
}>) {
  const { colors } = useTheme();
  return (
    <KeyboardAvoidingView
      style={styles.overlay}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <Pressable
        accessible={false}
        style={[StyleSheet.absoluteFill, styles.backdrop]}
        onPress={disabled ? undefined : onClose}
      />
      <SafeAreaView
        edges={["bottom", "left", "right"]}
        accessibilityViewIsModal
        style={[
          styles.sheet,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        <ScrollView
          style={styles.scroll}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <View style={styles.heading}>
            <Text
              accessibilityRole="header"
              style={[styles.title, { color: colors.secondary }]}
            >
              {title}
            </Text>
            {onToggle && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  expanded ? "Свернуть параметры" : "Развернуть параметры"
                }
                accessibilityState={{ expanded, disabled }}
                disabled={disabled}
                onPress={onToggle}
                style={styles.iconButton}
              >
                <AppIcon
                  name={expanded ? "collapse" : "expand"}
                  color={colors.secondary}
                  size={22}
                />
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Закрыть форму"
              disabled={disabled}
              onPress={onClose}
              style={styles.iconButton}
            >
              <AppIcon name="close" color={colors.secondary} size={22} />
            </Pressable>
          </View>
          {children}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end" },
  backdrop: { backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    maxHeight: "85%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    overflow: "hidden",
  },
  handle: {
    width: 32,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 8,
  },
  scroll: { flexGrow: 0 },
  content: { paddingHorizontal: 16, paddingBottom: 16, gap: 12 },
  heading: { flexDirection: "row", alignItems: "center" },
  title: { flex: 1, fontSize: 14, fontWeight: "600" },
  iconButton: {
    minWidth: 48,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
});
