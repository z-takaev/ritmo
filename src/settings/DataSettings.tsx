import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import type { BackupPayload } from "../backup/model";
import { exportBackup, selectBackup } from "../backup/native";
import { BackupRepository } from "../backup/repository";
import { AppIcon } from "../components/AppIcon";
import { ActionRow, RowDivider, Section } from "../components/controls";
import { Button, ui } from "../components/ui";
import { useResetDataSession } from "../database/DataSession";
import { useTheme } from "../theme/ThemeProvider";
import { control, spacing } from "../theme/tokens";

export function DataSettings({
  busy,
  run,
  error,
}: {
  busy: boolean;
  run: (operation: () => Promise<void>) => Promise<void>;
  error: string | null;
}) {
  const database = useSQLiteContext();
  const reset = useResetDataSession();
  const { colors } = useTheme();
  const [pending, setPending] = useState<BackupPayload | null>(null);
  const restore = () => {
    if (!pending || busy) return;
    const selected = pending;
    Alert.alert(
      "Заменить текущие данные?",
      "Задачи, привычки, награды, монеты и настройки будут заменены выбранной копией. Это действие нельзя отменить. Перед импортом сохраните текущую копию.",
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Заменить данные",
          style: "destructive",
          onPress: () =>
            void run(async () => {
              await new BackupRepository(database).restore(selected.data);
              reset();
            }),
        },
      ],
    );
  };
  const confirmReset = () =>
    Alert.alert(
      "Удалить все данные?",
      "Задачи, привычки, награды и история монет будут удалены. Настройки вернутся к начальным. Восстановить данные можно только из ранее сохранённой копии.",
      [
        { text: "Отмена", style: "cancel" },
        {
          text: "Удалить всё",
          style: "destructive",
          onPress: () =>
            void run(async () => {
              await new BackupRepository(database).clear();
              reset();
            }),
        },
      ],
    );
  return (
    <>
      <Section grouped title="Данные">
        <ActionRow
          icon="export"
          label="Создать копию"
          accessibilityHint="Сохранить резервную копию или поделиться файлом"
          disabled={busy}
          onPress={() => void run(() => exportBackup(database))}
        />
        <RowDivider />
        <ActionRow
          icon="import"
          label="Восстановить из файла"
          accessibilityHint="Выбрать и проверить резервную копию"
          disabled={busy}
          onPress={() =>
            void run(async () => {
              setPending(null);
              setPending(await selectBackup());
            })
          }
        />
        {pending && (
          <View style={[ui.stack, { paddingVertical: spacing.sm }]}>
            <Text style={[ui.caption, { color: colors.text }]}>
              Копия проверена ·{" "}
              {new Date(pending.createdAt).toLocaleString("ru-RU")}
              {"\n"}Задач: {pending.data.tasks.length} · Привычек:{" "}
              {
                pending.data.habits.filter((row) => row.deleted_at === null)
                  .length
              }{" "}
              · Наград:{" "}
              {
                pending.data.goals.filter((row) => row.deleted_at === null)
                  .length
              }
              {"\n"}Операций монет: {pending.data.coin_operations.length}
            </Text>
            <Button
              label="Восстановить из копии"
              tone="danger"
              disabled={busy}
              onPress={restore}
            />
            <Button
              label="Отменить выбор"
              tone="plain"
              disabled={busy}
              onPress={() => setPending(null)}
            />
          </View>
        )}

        {error && (
          <Text
            accessibilityRole="alert"
            style={[
              ui.caption,
              { color: colors.danger, paddingVertical: spacing.sm },
            ]}
          >
            {error}
          </Text>
        )}
      </Section>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Удалить все данные"
        accessibilityHint="Запросит подтверждение сброса"
        accessibilityState={{ disabled: busy }}
        disabled={busy}
        onPress={confirmReset}
        style={({ pressed }) => [
          ui.formGroup,
          {
            minHeight: control.touch,
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            paddingVertical: spacing.sm,
            backgroundColor: pressed ? colors.dangerSurface : "transparent",
            opacity: busy ? 0.45 : 1,
          },
        ]}
      >
        <AppIcon name="trash" size={control.icon} color={colors.danger} />
        <Text style={[ui.body, { color: colors.danger, flex: 1 }]}>
          Удалить все данные
        </Text>
      </Pressable>
    </>
  );
}
