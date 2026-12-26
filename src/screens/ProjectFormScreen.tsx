import { useFormDirty } from "../components/useFormDirty";
import { useRef, useState } from "react";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Text, View } from "react-native";
import { BottomSheet } from "../components/BottomSheet";
import { IconButton, TextField } from "../components/controls";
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
  return <ProjectForm route={route} navigation={navigation} />;
}
export function ProjectForm({
  route,
  navigation,
  preview,
}: {
  route: { params?: RootStackParams["ProjectForm"] };
  navigation: { goBack: () => void };
  preview?: { title: string; color: string };
}) {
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
  const [draftTitle, setTitle] = useState(project?.title ?? "");
  const [draftColor, setColor] = useState<string>(
    project?.color ?? projectColors[0],
  );
  const title = preview?.title ?? draftTitle;
  const color = preview?.color ?? draftColor;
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
      else await create({ title, color });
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
  const dirty = useFormDirty({ title, color });
  return (
    <BottomSheet
      icon="projects"
      footer={
        !missing && (
          <View style={ui.formActions}>
            <Button
              size="form"
              label={
                saving
                  ? "Сохраняем…"
                  : id === undefined
                    ? "Добавить проект"
                    : "Сохранить"
              }
              tone="primary"
              disabled={disabled || !title.trim()}
              onPress={() => void save()}
            />
            {id !== undefined && (
              <IconButton
                icon="trash"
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
          </View>
        )
      }
      dirty={dirty}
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
          <TextField
            autoFocus={!preview && id === undefined}
            accessibilityLabel="Название проекта, обязательное поле"
            value={title}
            onChangeText={setTitle}
            editable={!disabled}
            placeholder="Название проекта"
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
        </>
      )}
    </BottomSheet>
  );
}
