import { TouchHint, type TouchTarget } from "../help/TouchHint";
import { useState, type PropsWithChildren, type ReactNode } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type LayoutChangeEvent,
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
  touchHint,
}: {
  touchHint?: TouchTarget;
  compact?: boolean;
  icon: AppIconName;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: "secondary" | "danger" | "plain" | "tinted";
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
          tone === "tinted" && { width: 32, height: 32, borderRadius: 11 },
          compact && { width: 30, height: 30, borderRadius: 8 },
          {
            backgroundColor:
              tone === "danger"
                ? colors.dangerSurface
                : focused ||
                    tone === "tinted" ||
                    (icon === "edit" && tone !== "plain")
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
      {touchHint && <TouchHint target={touchHint} />}
    </Pressable>
  );
}

type ActionRowProps = {
  touchHint?: TouchTarget;
  icon: AppIconName;
  label: string;
  value?: string;
  accessibilityHint?: string;
  onPress: () => void;
  disabled?: boolean;
  expanded?: boolean;
};

export function ActionRow({
  touchHint,
  icon,
  label,
  value,
  accessibilityHint,
  onPress,
  disabled,
  expanded,
}: ActionRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}. ${value}` : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, expanded }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.actionRow,
        { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
      ]}
    >
      <AppIcon name={icon} size={control.icon} color={colors.accentText} />
      <View style={styles.actionLabels}>
        <Text style={[ui.body, { color: colors.text, flexShrink: 1 }]}>
          {label}
        </Text>
        {value && (
          <Text
            style={[ui.caption, { color: colors.secondary, flexShrink: 1 }]}
          >
            {value}
          </Text>
        )}
      </View>
      <AppIcon
        name={
          expanded === undefined ? "next" : expanded ? "collapse" : "expand"
        }
        size={18}
        color={colors.secondary}
      />
      {touchHint && <TouchHint target={touchHint} />}
    </Pressable>
  );
}

export function RowDivider() {
  const { colors } = useTheme();
  return (
    <View
      style={{
        height: StyleSheet.hairlineWidth,
        backgroundColor: colors.border,
        marginLeft: control.icon + spacing.md,
      }}
    />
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
  onLayout,
  grouped = false,
}: PropsWithChildren<{
  title: string;
  subtitle?: string;
  onLayout?: (e: LayoutChangeEvent) => void;
  grouped?: boolean;
}>) {
  const { colors } = useTheme();
  const surface = { backgroundColor: colors.surface };
  return (
    <View
      onLayout={onLayout}
      style={grouped ? { gap: spacing.xs } : [ui.panel, surface]}
    >
      <View
        style={{ gap: spacing.xs, paddingHorizontal: grouped ? spacing.xs : 0 }}
      >
        <Text
          accessibilityRole="header"
          style={
            grouped
              ? [typography.control, { color: colors.secondary }]
              : [ui.sectionTitle, { color: colors.text }]
          }
        >
          {title}
        </Text>
        {subtitle && (
          <Text style={[ui.caption, { color: colors.secondary }]}>
            {subtitle}
          </Text>
        )}
      </View>
      {grouped ? (
        <View style={[ui.formGroup, surface]}>{children}</View>
      ) : (
        children
      )}
    </View>
  );
}

export function SwitchRow({
  label,
  value,
  onValueChange,
  disabled,
  icon,
  accessibilityLabel = label,
  variant = "native",
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
  accessibilityLabel?: string;
  variant?: "native" | "contained";
  disabled?: boolean;
  icon?: AppIconName;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked: value, disabled }}
      aria-checked={value}
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      style={({ pressed }) => [
        styles.switchRow,
        { opacity: pressed ? 0.7 : 1 },
      ]}
    >
      {icon && (
        <AppIcon name={icon} size={control.icon} color={colors.accentText} />
      )}
      <Text style={[ui.body, { color: colors.text, flex: 1 }]}>{label}</Text>
      <View
        pointerEvents="none"
        importantForAccessibility="no-hide-descendants"
        aria-hidden
        accessibilityElementsHidden
      >
        <TouchHint target="multiple" />
        {variant === "contained" ? (
          <View
            style={[
              styles.switchTrack,
              {
                backgroundColor: value ? colors.accentText : colors.secondary,
                alignItems: value ? "flex-end" : "flex-start",
                opacity: disabled && !value ? 0.6 : 1,
              },
            ]}
          >
            <View
              style={[styles.switchThumb, { backgroundColor: colors.surface }]}
            />
          </View>
        ) : (
          <Switch
            accessible={false}
            focusable={false}
            value={value}
            onValueChange={onValueChange}
            disabled={disabled}
            thumbColor={value ? colors.accentText : colors.secondary}
            trackColor={{ false: colors.border, true: colors.accentSurface }}
          />
        )}
      </View>
    </Pressable>
  );
}

export function ListDisclosure({
  inForm = false,
  label,
  expanded,
  disabled,
  onPress,
}: {
  inForm?: boolean;
  label: string;
  expanded: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.listDisclosure,
        inForm && { marginVertical: 0, marginHorizontal: 0 },
        { backgroundColor: pressed ? colors.accentSurface : "transparent" },
      ]}
    >
      {inForm && <TouchHint target="more" />}
      <AppIcon
        name={expanded ? "expand" : "next"}
        size={18}
        color={colors.secondary}
      />
      <Text
        style={[
          ui.caption,
          { color: colors.secondary, fontWeight: "500", flexShrink: 1 },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}
export function DisclosureRow({
  children,
  ...props
}: PropsWithChildren<Omit<ActionRowProps, "onPress" | "expanded">>) {
  const [expanded, setExpanded] = useState(false);
  return (
    <>
      <ActionRow
        {...props}
        expanded={expanded}
        onPress={() => setExpanded(!expanded)}
      />
      {expanded && (
        <View style={{ paddingBottom: spacing.sm }}>{children}</View>
      )}
    </>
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
  options: readonly { value: T; label: string; touchHint?: TouchTarget }[];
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
          touchHint={option.touchHint}
          label={option.label}
          style={{ borderRadius: 18, paddingHorizontal: scrollable ? 12 : 8 }}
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
  switchTrack: {
    width: 40,
    height: 24,
    paddingHorizontal: 3,
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  switchThumb: { width: 18, height: 18, borderRadius: 9 },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: control.touch,
    gap: spacing.sm,
  },
  listDisclosure: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: control.touch,
    paddingHorizontal: 10,
    marginHorizontal: spacing.xs,
    marginVertical: spacing.md,
    borderRadius: radius.sm,
  },
  actionLabels: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    columnGap: spacing.sm,
  },
  actionRow: {
    paddingVertical: spacing.sm,
    flexDirection: "row",
    alignItems: "center",
    minHeight: control.touch,
    gap: spacing.md,
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 6,
    rowGap: 0,
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
  },
});
