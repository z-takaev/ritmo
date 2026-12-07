import { useRef, useState } from "react";
import { CommonActions } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Text, TextInput } from "react-native";
import { BottomSheet } from "../components/BottomSheet";
import { Button, LoadState, ui } from "../components/ui";
import type { RootStackParams } from "../navigation/types";
import { ColorPicker } from "../projects/ColorPicker";
import { projectColors } from "../projects/model";
import { ProjectBadge } from "../projects/ProjectBadge";
import { useProjects } from "../projects/ProjectsProvider";
import { useTheme } from "../theme/ThemeProvider";

export function ProjectFormScreen({
  navigation,
  route,
}: NativeStackScreenProps<RootStackParams, "ProjectForm">) {
  const { colors } = useTheme();
  const {
    projects,
    create,
    update,
    remove,
    busy,
    loading,
    error: loadError,
    reload,
  } = useProjects();
  const id = route.params?.projectId;
  const project = projects.find((item) => item.id === id);
  const [title, setTitle] = useState(project?.title ?? "");
  const [color, setColor] = useState<string>(
    project?.color ?? projectColors[0],
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const locked = useRef(false);
  const missing = id !== undefined && !project;
  const disabled = busy || saving || loading || !!loadError || missing;
  const save = async () => {
    if (disabled || locked.current) return;
    locked.current = true;
    setSaving(true);
    setError(null);
    try {
      if (id !== undefined) await update(id, { title, color });
      else {
        const createdId = await create({ title, color });
        if (route.params?.selectionKey)
          navigation.dispatch({
            ...CommonActions.setParams({ selectedProjectId: createdId }),
            source: route.params.selectionKey,
          });
      }
      navigation.goBack();
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Не удалось сохранить проект.",
      );
    } finally {
      locked.current = false;
      setSaving(false);
    }
  };
  return (
    <BottomSheet
      title={id === undefined ? "Новый проект" : "Изменить проект"}
      disabled={busy || saving}
      onClose={() => navigation.goBack()}
    >
      <LoadState
        loading={loading}
        error={loadError}
        retry={() => void reload()}
      />
      {missing ? (
        <Text style={[ui.body, { color: colors.danger }]}>
          Проект не найден.
        </Text>
      ) : (
        <>
          <TextInput
            autoFocus={id === undefined}
            accessibilityLabel="Название проекта, обязательное поле"
            value={title}
            onChangeText={setTitle}
            editable={!disabled}
            placeholder="Название проекта"
            placeholderTextColor={colors.secondary}
            style={[
              ui.input,
              { color: colors.text, borderColor: colors.border },
            ]}
            onSubmitEditing={() => {
              if (title.trim()) void save();
            }}
          />
          <ProjectBadge title={title.trim() || "Новый проект"} color={color} />
          <ColorPicker value={color} onChange={setColor} disabled={disabled} />
          {error && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              {error}
            </Text>
          )}
          <Button
            label={
              saving
                ? "Сохраняем…"
                : id === undefined
                  ? "Создать проект"
                  : "Сохранить"
            }
            tone="primary"
            disabled={disabled || !title.trim()}
            onPress={() => void save()}
          />
          {id !== undefined && (
            <Button
              label="Удалить проект, сохранив задачи"
              tone="danger"
              disabled={disabled}
              onPress={() => {
                if (locked.current) return;
                locked.current = true;
                setSaving(true);
                void remove(id)
                  .then(() => navigation.goBack())
                  .catch((reason: unknown) =>
                    setError(
                      reason instanceof Error
                        ? reason.message
                        : "Не удалось удалить проект.",
                    ),
                  )
                  .finally(() => {
                    locked.current = false;
                    setSaving(false);
                  });
              }}
            />
          )}
        </>
      )}
    </BottomSheet>
  );
}
