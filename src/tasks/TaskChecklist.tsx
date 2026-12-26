import { TouchHint } from "../help/TouchHint";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { Button, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import type { ChecklistItem } from "./model";

export function TaskChecklist({
  items,
  onChange,
  disabled,
}: {
  items: ChecklistItem[];
  onChange: (items: ChecklistItem[]) => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        styles.list,
        { backgroundColor: colors.background, borderColor: colors.border },
      ]}
    >
      <Text
        accessibilityRole="header"
        style={[ui.caption, styles.heading, { color: colors.text }]}
      >
        Чеклист
      </Text>
      {items.map((item, index) => (
        <View key={item.id} style={styles.row}>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={`Пункт ${index + 1}: ${item.title || "без названия"}`}
            accessibilityState={{ checked: item.completed, disabled }}
            disabled={disabled}
            onPress={() =>
              onChange(
                items.map((entry) =>
                  entry.id === item.id
                    ? { ...entry, completed: !entry.completed }
                    : entry,
                ),
              )
            }
            style={styles.iconButton}
          >
            {index === 0 && <TouchHint target="checkItem" />}
            <View
              style={[
                styles.checkbox,
                {
                  borderColor: item.completed
                    ? colors.accent
                    : colors.secondary,
                  backgroundColor: item.completed
                    ? colors.accentSurface
                    : "transparent",
                },
              ]}
            >
              {item.completed && (
                <Text style={{ color: colors.accentText }}>✓</Text>
              )}
            </View>
          </Pressable>
          <TextInput
            accessibilityLabel={`Название пункта ${index + 1}`}
            value={item.title}
            editable={!disabled}
            placeholder="Пункт чеклиста"
            placeholderTextColor={colors.secondary}
            onChangeText={(title) =>
              onChange(
                items.map((entry) =>
                  entry.id === item.id ? { ...entry, title } : entry,
                ),
              )
            }
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.border,
                textDecorationLine: item.completed ? "line-through" : "none",
              },
            ]}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Удалить пункт ${index + 1}`}
            disabled={disabled}
            onPress={() =>
              onChange(items.filter((entry) => entry.id !== item.id))
            }
            style={styles.iconButton}
          >
            <AppIcon name="close" size={18} color={colors.secondary} />
          </Pressable>
        </View>
      ))}
      <Button
        touchHint="newItem"
        label="Добавить пункт чеклиста"
        tone="plain"
        disabled={disabled}
        onPress={() =>
          onChange([
            ...items,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
              title: "",
              completed: false,
            },
          ])
        }
      />
    </View>
  );
}
const styles = StyleSheet.create({
  list: { gap: 4, padding: 12, borderWidth: 1, borderRadius: 12 },
  heading: { fontWeight: "600", lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center" },
  iconButton: {
    width: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  checkbox: {
    width: 21,
    height: 21,
    borderWidth: 1.5,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    borderBottomWidth: StyleSheet.hairlineWidth,
    fontSize: 15,
  },
});
