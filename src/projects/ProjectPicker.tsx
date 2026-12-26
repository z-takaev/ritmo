import { TouchHint } from "../help/TouchHint";
import { type ReactNode, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { AppIcon } from "../components/AppIcon";
import { FormChip } from "../components/FormChip";
import { ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { useProjects } from "./ProjectsProvider";
import type { ProjectFilter } from "./model";

type ProjectOptionsProps = {
  value: ProjectFilter;
  onChange: (value: ProjectFilter) => void;
  allowAll?: boolean;
  previewExpanded?: boolean;
  disabled?: boolean;
};

export function ProjectOptions({
  value,
  onChange,
  allowAll = false,
  disabled = false,
}: ProjectOptionsProps) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const { projects, loading, error } = useProjects();
  const options = [
    ...(allowAll
      ? [
          {
            value: "all" as const,
            title: "Все проекты",
            color: colors.secondary,
          },
        ]
      : []),
    { value: null, title: "Без проекта", color: colors.secondary },
    ...projects.map((item) => ({
      value: item.id,
      title: item.title,
      color: item.color,
    })),
  ];
  return (
    <View style={styles.options}>
      {!loading && !error && (
        <>
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 240 }}
          >
            <View style={styles.optionBlocks}>
              {options.map((item) => {
                const selected = item.value === value;
                return (
                  <View
                    key={String(item.value)}
                    style={[
                      styles.optionBlock,
                      fontScale > 1.3 && { flexBasis: "100%" },
                    ]}
                  >
                    <FormChip
                      accessibilityRole="radio"
                      selected={selected}
                      disabled={disabled}
                      accessibilityLabel={item.title}
                      onPress={() => onChange(item.value)}
                    >
                      <AppIcon
                        name={item.value === "all" ? "tasks" : "projects"}
                        color={item.color}
                        size={17}
                      />
                      <Text
                        numberOfLines={1}
                        style={[styles.optionTitle, { color: colors.text }]}
                      >
                        {item.title}
                      </Text>
                    </FormChip>
                    {item.value === 1 ? (
                      <TouchHint target="chooseProject" />
                    ) : item.value === "all" ? (
                      <TouchHint target="allProjects" />
                    ) : null}
                  </View>
                );
              })}
            </View>
          </ScrollView>
          {!projects.length && (
            <Text
              style={[
                ui.caption,
                { color: colors.secondary, paddingHorizontal: 8 },
              ]}
            >
              Проектов пока нет
            </Text>
          )}
        </>
      )}
    </View>
  );
}

export function ProjectPicker({
  previewExpanded,
  trailing,
  value,
  onChange,
  allowAll = false,
  disabled = false,
}: ProjectOptionsProps & { trailing?: ReactNode }) {
  const { colors } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = !!trailing && width / fontScale >= 310;
  const { projects, loading, error } = useProjects();
  const [open, setExpanded] = useState(false);
  const expanded = previewExpanded ?? open;
  const project = projects.find((item) => item.id === value);
  const title =
    value === "all" ? "Все проекты" : (project?.title ?? "Без проекта");
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: compact ? "row" : "column", gap: 8 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Проект: ${title}. Выбрать`}
          accessibilityState={{
            expanded,
            disabled: disabled || loading || !!error,
          }}
          disabled={disabled || loading || !!error}
          onPress={() => setExpanded(!expanded)}
          style={({ pressed }) => [
            styles.filter,
            compact && [styles.compact, { width: 148 * fontScale }],
            {
              backgroundColor: colors.surface,
              borderColor: expanded ? colors.accentText : "transparent",
              opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
            },
          ]}
        >
          {(!compact || project) && (
            <AppIcon
              name={value === "all" ? "tasks" : "projects"}
              color={project?.color ?? colors.accentText}
              size={compact ? 16 : 21}
            />
          )}
          <View style={styles.filterText}>
            {!trailing && (
              <Text style={[styles.label, { color: colors.secondary }]}>
                Проект
              </Text>
            )}
            <Text
              numberOfLines={1}
              style={[styles.filterTitle, { color: colors.text }]}
            >
              {title}
            </Text>
          </View>
          <AppIcon
            name={expanded ? "collapse" : "expand"}
            size={18}
            color={colors.secondary}
          />
          <TouchHint target="filter" />
        </Pressable>
        {trailing}
      </View>

      {expanded && (
        <ProjectOptions
          value={value}
          allowAll={allowAll}
          disabled={disabled}
          onChange={(next) => {
            onChange(next);
            setExpanded(false);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  filter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 16,
  },
  compact: { paddingHorizontal: 10, gap: 6, minHeight: 48 },
  filterText: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  filterTitle: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: "500",
    includeFontPadding: false,
  },
  options: { gap: 4 },
  optionBlocks: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 8,
    rowGap: 0,
  },
  optionBlock: { flexBasis: "48%", maxWidth: "100%" },
  optionTitle: {
    flexShrink: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 19,
    fontWeight: "500",
    includeFontPadding: false,
  },
});
