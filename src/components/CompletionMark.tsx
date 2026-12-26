import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";

export function CompletionMark({
  checked,
  disabled = false,
}: {
  checked: boolean;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Svg width={21} height={21} viewBox="0 0 21 21" accessible={false}>
      {checked ? (
        <>
          <Circle cx={10.5} cy={10.5} r={10.5} fill={colors.accentText} />
          <Path
            d="M6 10.5l3 3 6-6"
            fill="none"
            stroke={colors.surface}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      ) : (
        <Circle
          cx={10.5}
          cy={10.5}
          r={9.6}
          fill="none"
          stroke={disabled ? colors.border : colors.secondary}
          strokeWidth={1.75}
        />
      )}
    </Svg>
  );
}
