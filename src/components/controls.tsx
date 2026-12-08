import { useState, type PropsWithChildren, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { control, radius, spacing, typography } from "../theme/tokens";
import { AppIcon, type AppIconName } from "./AppIcon";
import { Button, ui } from "./ui";

export function IconButton({
  icon,
  label,
  onPress,
  disabled,
  tone = "secondary",
  compact = false,
}: {
  compact?: boolean;
  icon: AppIconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "secondary" | "danger" | "plain";
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={({ pressed }) => [
        styles.iconTouch,
        { opacity: disabled ? 0.45 : pressed ? 0.65 : 1 },
      ]}
    >
      <View
        style={[
          styles.iconSurface,
          compact && { width: 30, height: 30, borderRadius: 8 },
          {
            backgroundColor:
              tone === "danger"
                ? colors.dangerSurface
                : focused || icon === "edit"
                  ? colors.accentSurface
                  : "transparent",
            borderColor: focused
              ? colors.accentText
              : tone === "secondary"
                ? colors.border
                : "transparent",
          },
        ]}
      >
        <AppIcon
          name={icon}
          size={compact ? 16 : control.icon}
          color={tone === "danger" ? colors.danger : colors.accentText}
        />
      </View>
    </Pressable>
  );
}

export function ActionRow({
  icon,
  label,
  description,
  onPress,
  disabled,
}: {
  icon: AppIconName;
  label: string;
  description?: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={description ? `${label}. ${description}` : label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: control.touch,
        paddingVertical: spacing.sm,
        opacity: disabled ? 0.45 : pressed ? 0.7 : 1,
      })}
    >
      <AppIcon name={icon} size={control.icon} color={colors.accentText} />
      <View style={{ flex: 1, gap: spacing.xs }}>
        <Text style={[ui.body, { color: colors.text }]}>{label}</Text>
        {description && (
          <Text style={[ui.caption, { color: colors.secondary }]}>
            {description}
          </Text>
        )}
      </View>
      <AppIcon name="next" size={18} color={colors.secondary} />
    </Pressable>
  );
}

export function TextField({
  label,
  error,
  trailing,
  highlighted,
  containerStyle,
  style,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & {
  label?: string;
  error?: string | null;
  trailing?: ReactNode;
  highlighted?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, containerStyle]}>
      {label && (
        <Text style={[ui.caption, { color: colors.secondary }]}>{label}</Text>
      )}
      <View
        style={[
          styles.inputSurface,
          {
            backgroundColor: colors.background,
            borderColor: error
              ? colors.danger
              : focused || highlighted
                ? colors.accentText
                : colors.border,
            opacity: props.editable === false ? 0.65 : 1,
          },
        ]}
      >
        <TextInput
          {...props}
          accessibilityLabel={props.accessibilityLabel ?? label}
          placeholderTextColor={colors.secondary}
          selectionColor={colors.accentText}
          underlineColorAndroid="transparent"
          onFocus={(event) => {
            setFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocused(false);
            onBlur?.(event);
          }}
          style={[styles.input, { color: colors.text }, style]}
        />
        {trailing}
      </View>
      {!!error && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          {error}
        </Text>
      )}
    </View>
  );
}

export function Section({
  title,
  subtitle,
  children,
}: PropsWithChildren<{ title: string; subtitle?: string }>) {
  const { colors } = useTheme();
  return (
    <View
      style={[
        ui.panel,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <View style={{ gap: spacing.xs }}>
        <Text
          accessibilityRole="header"
          style={[ui.sectionTitle, { color: colors.text }]}
        >
          {title}
        </Text>
        {subtitle && (
          <Text style={[ui.caption, { color: colors.secondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {children}
    </View>
  );
}

export function SwitchRow({
  label,
  value,
  onValueChange,
  disabled,
  icon,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  disabled?: boolean;
  icon?: AppIconName;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.switchRow}>
      {icon && (
        <AppIcon name={icon} size={control.icon} color={colors.accentText} />
      )}
      <Text style={[ui.body, { color: colors.text, flex: 1 }]}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onValueChange}
        disabled={disabled}
        trackColor={{ false: colors.border, true: colors.accent }}
      />
    </View>
  );
}

export function DisclosureRow({
  label,
  value,
  expanded,
  onPress,
  disabled,
}: {
  label: string;
  value?: string;
  expanded: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      accessibilityState={{ expanded, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.disclosure,
        { opacity: disabled ? 0.5 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text
        style={[
          ui.caption,
          { color: colors.text, flexShrink: 1, fontWeight: "500" },
        ]}
      >
        {label}
      </Text>
      {value && (
        <Text
          style={[
            ui.caption,
            { color: colors.secondary, flex: 1, textAlign: "right" },
          ]}
        >
          {value}
        </Text>
      )}
      <AppIcon
        name={expanded ? "collapse" : "expand"}
        size={18}
        color={colors.secondary}
      />
    </Pressable>
  );
}

export function ChoiceGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  disabled,
  scrollable = false,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  disabled?: boolean;
  scrollable?: boolean;
}) {
  const choices = (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={[styles.choices, scrollable && { flexWrap: "nowrap" }]}
    >
      {options.map((option) => (
        <Button
          key={option.value}
          label={option.label}
          accessibilityRole="radio"
          selected={value === option.value}
          disabled={disabled}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
  return scrollable ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
    >
      {choices}
    </ScrollView>
  ) : (
    choices
  );
}

export function ListRow({
  children,
  style,
}: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return (
    <View accessible={false} style={[styles.listRow, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.xs, minWidth: 0 },
  inputSurface: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
  },
  input: {
    ...typography.field,
    flex: 1,
    minWidth: 0,
    minHeight: control.touch - 2,
    paddingHorizontal: 0,
    paddingVertical: spacing.sm,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  iconTouch: {
    width: control.touch,
    minHeight: control.touch,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  iconSurface: {
    width: control.compact,
    height: control.compact,
    borderWidth: 1,
    borderRadius: control.radius,
    alignItems: "center",
    justifyContent: "center",
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: control.touch,
    gap: spacing.sm,
  },
  disclosure: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: control.touch,
    gap: spacing.sm,
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: spacing.sm,
    rowGap: 0,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
});
