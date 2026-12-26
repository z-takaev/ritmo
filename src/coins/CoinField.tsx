import { TouchHint } from "../help/TouchHint";
import { Text, View, useWindowDimensions } from "react-native";
import { AppIcon } from "../components/AppIcon";
import { TextField } from "../components/controls";
import { ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import type { Difficulty } from "../tasks/model";
import { useCoins } from "./CoinsProvider";

type CoinFieldProps = {
  accessibilityLabel: string;
  value: string;
  onChangeText: (text: string) => void;
  editable: boolean;
  placeholder?: string;
};

export function CoinField({ value, ...props }: CoinFieldProps) {
  const { colors } = useTheme();
  const { fontScale } = useWindowDimensions();
  const digits = Math.max(value.length, props.placeholder?.length ?? 0, 5);
  return (
    <TextField
      {...props}
      value={value}
      keyboardType="number-pad"
      containerStyle={{
        width: Math.min(220, 56 + Math.ceil(digits * 10 * fontScale)),
        maxWidth: "100%",
      }}
      style={{
        textAlign: "right",
        fontVariant: ["tabular-nums"],
        fontWeight: "500",
      }}
      trailing={
        <View pointerEvents="none" style={{ marginLeft: 8 }}>
          <AppIcon name="coins" color={colors.coin} size={19} />
        </View>
      }
    />
  );
}

export function RewardField({
  difficulty,
  ...props
}: CoinFieldProps & { difficulty: Difficulty }) {
  const { colors } = useTheme();
  const { rates, loading, error } = useCoins();
  const rate = loading || error ? undefined : String(rates[difficulty]);
  return (
    <View style={[ui.row, { justifyContent: "space-between" }]}>
      <View style={{ flexGrow: 1, flexBasis: 144, gap: 3 }}>
        <Text style={[ui.caption, { color: colors.text, fontWeight: "500" }]}>
          Индивидуальная награда
        </Text>
        <Text style={{ color: colors.secondary, fontSize: 13 }}>
          По тарифу сложности{rate !== undefined ? ` · ${rate}` : ""}
        </Text>
      </View>
      <View
        pointerEvents="none"
        style={{ position: "absolute", right: 48, top: "50%", zIndex: 1 }}
      >
        <TouchHint target="amount" />
      </View>
      <CoinField {...props} placeholder={rate ?? "—"} />
    </View>
  );
}
