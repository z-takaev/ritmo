import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AppIcon, type AppIconName } from "../components/AppIcon";
import { DisclosureRow, IconButton, RowDivider } from "../components/controls";
import { ui } from "../components/ui";
import { useSettings } from "../settings/SettingsProvider";
import { useFeedbackAudio } from "../tasks/CompletionAudioProvider";
import { useTheme } from "../theme/ThemeProvider";
import { completionSounds, rewardSounds, type FeedbackSoundId } from "./model";

type SoundOption<Id> = { id: Id; label: string; description: string };
function SoundChoice<Id extends FeedbackSoundId>({
  icon,
  label,
  hint,
  options,
  value,
  disabled,
  onSelect,
  onPreview,
}: {
  icon: AppIconName;
  hint: string;
  label: string;
  options: readonly SoundOption<Id>[];
  value: Id;
  disabled: boolean;
  onSelect: (id: Id) => void;
  onPreview: (id: Id) => void;
}) {
  const { colors } = useTheme();
  return (
    <DisclosureRow
      icon={icon}
      label={label}
      accessibilityHint={hint}
      value={options.find((sound) => sound.id === value)?.label}
      disabled={disabled}
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={hint}
        style={{ gap: 4 }}
      >
        <Text style={[ui.caption, { color: colors.secondary }]}>{hint}</Text>
        {options.map((sound) => (
          <View
            key={sound.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              backgroundColor:
                value === sound.id ? colors.accentSurface : "transparent",
              borderRadius: 12,
            }}
          >
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ checked: value === sound.id, disabled }}
              accessibilityLabel={`${sound.label}. ${sound.description}`}
              disabled={disabled}
              onPress={() => onSelect(sound.id)}
              style={{
                flex: 1,
                flexDirection: "row",
                alignItems: "center",
                minHeight: 56,
                gap: 8,
                padding: 8,
              }}
            >
              <View style={{ width: 20 }}>
                {value === sound.id && (
                  <AppIcon name="check" size={18} color={colors.accentText} />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[ui.body, { color: colors.text }]}>
                  {sound.label}
                </Text>
                <Text style={[ui.caption, { color: colors.secondary }]}>
                  {sound.description}
                </Text>
              </View>
            </Pressable>
            <IconButton
              icon="play"
              label={`Прослушать: ${sound.label}`}
              tone="plain"
              disabled={disabled}
              onPress={() => onPreview(sound.id)}
            />
          </View>
        ))}
      </View>
    </DisclosureRow>
  );
}

export function SoundSettings({ disabled }: { disabled: boolean }) {
  const { colors } = useTheme();
  const { completionSound, saveCompletionSound, rewardSound, saveRewardSound } =
    useSettings();
  const { preview, error: playbackError } = useFeedbackAudio();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const locked = useRef(false);
  const select = async <Id extends FeedbackSoundId>(
    id: Id,
    save: (value: Id) => Promise<void>,
  ) => {
    if (locked.current || disabled) return;
    locked.current = true;
    setSaving(true);
    setError(null);
    try {
      await save(id);
      preview(id);
    } catch {
      setError("Не удалось сохранить звук. Повторите попытку.");
    } finally {
      locked.current = false;
      setSaving(false);
    }
  };
  return (
    <>
      <SoundChoice
        icon="tasks"
        label="Задачи"
        hint="Звук выполнения задач и привычек"
        options={completionSounds}
        value={completionSound}
        disabled={disabled || saving}
        onSelect={(id) => void select(id, saveCompletionSound)}
        onPreview={preview}
      />
      <RowDivider />
      <SoundChoice
        icon="gift"
        label="Награды"
        hint="Звук получения награды"
        options={rewardSounds}
        value={rewardSound}
        disabled={disabled || saving}
        onSelect={(id) => void select(id, saveRewardSound)}
        onPreview={preview}
      />
      {(error || playbackError) && (
        <Text
          accessibilityRole="alert"
          style={[ui.caption, { color: colors.danger }]}
        >
          {error || playbackError}
        </Text>
      )}
    </>
  );
}
