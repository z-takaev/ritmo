import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { Button, LoadState, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { useProjects } from "./ProjectsProvider";
import type { ProjectFilter } from "./model";

type ProjectOptionsProps = {
  value: ProjectFilter;
  onChange: (value: ProjectFilter) => void;
  allowAll?: boolean;
  onCreate?: () => void;
  disabled?: boolean;
};

export function ProjectOptions({
  value,
  onChange,
  allowAll = false,
  onCreate,
  disabled = false,
}: ProjectOptionsProps) {
  const { colors } = useTheme();
  const { projects, loading, error, reload } = useProjects();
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
    <View
      style={[
        styles.options,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      <LoadState loading={loading} error={error} retry={() => void reload()} />
      {!loading && !error && (
        <>
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            style={{ maxHeight: 240 }}
          >
            {options.map((item) => {
              const selected = item.value === value;
              return (
                <Pressable
                  key={String(item.value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected, selected, disabled }}
                  disabled={disabled}
                  accessibilityLabel={item.title}
                  onPress={() => onChange(item.value)}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: selected
                        ? colors.accentSurface
                        : "transparent",
                      opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <AppIcon
                    name={item.value === "all" ? "tasks" : "projects"}
                    color={item.color}
                    size={19}
                  />
                  <Text
                    numberOfLines={1}
                    style={[styles.optionTitle, { color: colors.text }]}
                  >
                    {item.title}
                  </Text>
                  {selected && (
                    <AppIcon name="check" size={18} color={colors.accentText} />
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
          {onCreate && (
            <Button
              label="Создать проект"
              disabled={disabled}
              onPress={onCreate}
            />
          )}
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
  value,
  onChange,
  allowAll = false,
  onCreate,
  disabled = false,
}: ProjectOptionsProps) {
  const { colors } = useTheme();
  const { projects, loading, error, reload } = useProjects();
  const [expanded, setExpanded] = useState(false);
  const project = projects.find((item) => item.id === value);
  const title =
    value === "all" ? "Все проекты" : (project?.title ?? "Без проекта");
  return (
    <View style={{ gap: 8 }}>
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
          {
            backgroundColor: colors.surface,
            borderColor: expanded ? colors.accentText : colors.border,
            opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
          },
        ]}
      >
        <AppIcon
          name={value === "all" ? "tasks" : "projects"}
          color={project?.color ?? colors.accentText}
          size={21}
        />
        <View style={styles.filterText}>
          <Text style={[styles.label, { color: colors.secondary }]}>
            Проект
          </Text>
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
      </Pressable>
      <LoadState loading={loading} error={error} retry={() => void reload()} />
      {expanded && (
        <ProjectOptions
          value={value}
          allowAll={allowAll}
          disabled={disabled}
          onChange={(next) => {
            onChange(next);
            setExpanded(false);
          }}
          onCreate={
            onCreate
              ? () => {
                  setExpanded(false);
                  onCreate();
                }
              : undefined
          }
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
    paddingVertical: 10,
    paddingHorizontal: 12,
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 12,
  },
  filterText: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  filterTitle: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: "500",
    includeFontPadding: false,
  },
  options: { borderWidth: 1, borderRadius: 12, padding: 6, gap: 4 },
  option: {
    minHeight: 48,
    padding: 10,
    gap: 10,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 8,
  },
  optionTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
    includeFontPadding: false,
  },
});
