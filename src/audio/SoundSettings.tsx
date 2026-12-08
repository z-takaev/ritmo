import { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { DisclosureRow, IconButton, Section } from "../components/controls";
import { ui } from "../components/ui";
import { useSettings } from "../settings/SettingsProvider";
import { useFeedbackAudio } from "../tasks/CompletionAudioProvider";
import { useTheme } from "../theme/ThemeProvider";
import { completionSounds, rewardSounds, type FeedbackSoundId } from "./model";

type SoundOption<Id> = { id: Id; label: string; description: string };
function SoundChoice<Id extends FeedbackSoundId>({
  label,
  options,
  value,
  disabled,
  onSelect,
  onPreview,
}: {
  label: string;
  options: readonly SoundOption<Id>[];
  value: Id;
  disabled: boolean;
  onSelect: (id: Id) => void;
  onPreview: (id: Id) => void;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={{ gap: 4 }}>
      <DisclosureRow
        label={label}
        value={options.find((sound) => sound.id === value)?.label}
        expanded={expanded}
        disabled={disabled}
        onPress={() => setExpanded(!expanded)}
      />
      {expanded && (
        <View
          accessibilityRole="radiogroup"
          accessibilityLabel={`Звук: ${label}`}
          style={{ gap: 4 }}
        >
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
      )}
    </View>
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
    <Section title="Звуки">
      <SoundChoice
        label="Выполнение задач"
        options={completionSounds}
        value={completionSound}
        disabled={disabled || saving}
        onSelect={(id) => void select(id, saveCompletionSound)}
        onPreview={preview}
      />
      <SoundChoice
        label="Выполнение цели"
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
    </Section>
  );
}
