import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useTheme } from "../theme/ThemeProvider";
import { isNewYearDate } from "./model";
import { useNewYear } from "./NewYear";
import { SnowPatch } from "./SnowSession";

export const decorative = {
  pointerEvents: "none",
  importantForAccessibility: "no-hide-descendants",
  accessibilityElementsHidden: true,
  "aria-hidden": true,
} as const;

export function SantaHat({ size }: { size: number }) {
  return (
    <View {...decorative} style={StyleSheet.absoluteFill}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path
          d="M43 19C49 8 56 3 65 5C77 7 83 16 84 26L78 25Q76 18 71 17L70 27Z"
          fill="#E85054"
          stroke="#08132B"
          strokeWidth={1.6}
          strokeLinejoin="round"
        />
        <Path d="M59 22Q64 14 71 13L69 25Z" fill="#BF3546" />
        <Path
          d="M42 16Q57 15 73 25C77 28 73 35 69 32Q55 23 42 24C37 24 37 16 42 16Z"
          fill="#FFF9F2"
          stroke="#08132B"
          strokeWidth={1.6}
        />
        <Circle
          cx={82}
          cy={27}
          r={5.4}
          fill="#FFF9F2"
          stroke="#08132B"
          strokeWidth={1.4}
        />
      </Svg>
    </View>
  );
}

const starPath =
  "M8 1L10 5.4L15 6L11.3 9.5L12.3 14.5L8 12L3.7 14.5L4.7 9.5L1 6L6 5.4Z";

export function CalendarStar({
  date,
  dense = false,
}: {
  date: string;
  dense?: boolean;
}) {
  const festive = useNewYear();
  const { colors, isDark } = useTheme();
  if (!festive || !isNewYearDate(date)) return null;
  return (
    <View
      {...decorative}
      style={{ position: "absolute", top: dense ? 0 : 3, right: dense ? 0 : 2 }}
    >
      <Svg width={11} height={11} viewBox="0 0 16 16">
        <Path
          d={starPath}
          fill={isDark ? "#FFDA73" : "#EEA515"}
          stroke={colors.surface}
          strokeWidth={1}
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}

export function ChristmasTree() {
  const { colors, isDark } = useTheme();
  const gold = isDark ? "#FFDA73" : "#F2B32D";
  return (
    <View {...decorative} style={{ marginBottom: 6 }}>
      <Svg width={116} height={96} viewBox="0 0 116 96">
        <Path
          d="M12 85Q30 76 58 81Q89 76 104 85Q86 93 58 93Q29 93 12 85Z"
          fill={colors.accentSurface}
        />
        <Path
          d="M58 71V84"
          stroke={colors.accentText}
          strokeWidth={7}
          strokeLinecap="round"
        />
        <Path
          d="M58 34L88 71Q92 77 84 78Q58 81 32 78Q24 77 28 71Z"
          fill={isDark ? "#4877C6" : "#3565BB"}
        />
        <Path
          d="M58 23L81 54Q85 60 78 61Q58 66 38 61Q31 60 35 54Z"
          fill={isDark ? "#679BEE" : "#538AEB"}
        />
        <Path
          d="M58 13L75 38Q78 43 72 44Q58 47 44 44Q38 43 41 38Z"
          fill={isDark ? "#9DC6FF" : "#82B6FF"}
        />
        <Path
          d={starPath}
          transform="translate(50 1)"
          fill={gold}
          stroke={gold}
          strokeLinejoin="round"
        />
        <Circle cx={54} cy={35} r={2.6} fill="white" />
        <Circle cx={66} cy={51} r={3} fill={gold} />
        <Circle cx={46} cy={56} r={2.4} fill="white" />
        <Circle cx={49} cy={71} r={3} fill={gold} />
        <Circle cx={73} cy={70} r={2.5} fill="white" />
        <Circle cx={22} cy={51} r={2} fill={colors.accent} />
        <Circle cx={34} cy={25} r={1.7} fill={colors.accent} />
        <Circle cx={89} cy={36} r={2.5} fill={colors.accent} />
        <Circle cx={98} cy={62} r={1.7} fill={colors.accent} />
      </Svg>
    </View>
  );
}

const snowCaps = {
  level:
    "M3 9Q5 4 11 4Q15 0 23 3Q28 1 32 4Q40 3 46 6Q52 6 54 8Q53 10 43 9L34 9Q31 9 31 12Q30 15 29 12L28 10Q27 8 21 9L14 9Q11 9 10 12Q9 15 8 12L8 10Q1 12 3 9Z",
  coins:
    "M18 7C22 4 29 6 34 5C40 3 43 3 48 4C56 0 66 1 70 5C75 5 78 9 79 12C80 15 76 15 74 13C71 10 69 9 65 10C59 12 55 8 50 9C45 10 43 12 39 10C33 7 27 9 21 9Q16 9 18 7Z",
};

export function BadgeFrost({ variant }: { variant: keyof typeof snowCaps }) {
  const { isDark } = useTheme();
  return (
    <View
      {...decorative}
      style={[
        StyleSheet.absoluteFill,
        {
          borderRadius: 16,
          borderWidth: 1,
          borderColor: isDark ? "#466587" : "#C5DFF5",
        },
      ]}
    >
      <SnowPatch
        variant={variant}
        style={{
          position: "absolute",
          top: -7,
          left: 1,
          right: 1,
        }}
      >
        <Svg
          width="100%"
          height={15}
          viewBox="0 0 80 15"
          preserveAspectRatio="none"
        >
          <Path
            d={snowCaps[variant]}
            fill={isDark ? "#D5EEFF" : "#FFFFFF"}
            stroke={isDark ? "#94C6EA" : "#A3CDED"}
            strokeWidth={0.9}
          />
        </Svg>
      </SnowPatch>
    </View>
  );
}

export function ButtonSnow() {
  const { isDark } = useTheme();
  return (
    <SnowPatch
      variant="button"
      style={{ position: "absolute", top: -4, left: 3 }}
    >
      <Svg width={42} height={20} viewBox="0 0 42 20">
        <Path
          d="M2 16Q3 10 9 9Q11 4 17 4Q22 0 28 2Q35 1 39 7Q41 10 36 9Q31 7 28 8Q25 8 24 11Q23 15 21 11Q20 9 16 11Q12 12 11 16Q10 20 8 17Q7 15 5 17Q1 20 2 16Z"
          fill={isDark ? "#E3F4FF" : "#FFFFFF"}
          stroke={isDark ? "#82B2DE" : "#A3CDED"}
          strokeWidth={1}
        />
      </Svg>
    </SnowPatch>
  );
}
