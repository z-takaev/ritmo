import { Text, View } from "react-native";
import { useCoins } from "../coins/CoinsProvider";
import { AppIcon } from "../components/AppIcon";
import { useTheme } from "../theme/ThemeProvider";
import { TouchHint } from "../help/TouchHint";
import { Segments } from "../components/Segments";
import { DifficultyBadge } from "./DifficultyBadge";
import { difficultyLabels, type Difficulty } from "./model";

export function DifficultyPicker({
  reward,
  value,
  onChange,
  disabled,
}: {
  reward: string;
  value: Difficulty;
  onChange: (value: Difficulty) => void;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  const { rates, loading, error } = useCoins();
  const amount = (difficulty: Difficulty) => {
    if (!reward.trim())
      return loading || error ? "—" : rates[difficulty].toLocaleString("ru-RU");
    const number = Number(reward);
    return Number.isSafeInteger(number) && number >= 0
      ? number.toLocaleString("ru-RU")
      : "—";
  };
  return (
    <Segments
      label="Сложность"
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={(Object.keys(difficultyLabels) as Difficulty[]).map(
        (difficulty) => ({
          value: difficulty,
          label: `Сложность: ${difficultyLabels[difficulty]}, монет за выполнение: ${amount(difficulty)}`,
          content: (
            <View style={{ alignItems: "center", gap: 2 }}>
              <DifficultyBadge difficulty={difficulty} labelSize={13} />
              {difficulty === "high" && <TouchHint target="high" />}
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
              >
                <AppIcon name="coins" size={14} color={colors.coin} />
                <Text
                  style={{ color: colors.text, fontSize: 13, flexShrink: 1 }}
                >
                  {amount(difficulty)}
                </Text>
              </View>
            </View>
          ),
        }),
      )}
    />
  );
}
