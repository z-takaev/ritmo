import { TouchHint } from "../help/TouchHint";
import { TextField } from "../components/controls";
import { useId, useState } from "react";
import {
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Rect,
  Stop,
} from "react-native-svg";
import { Button, ui } from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { hexToHsv, hsvToHex, projectColors } from "./model";

export function ColorPicker({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
}) {
  const { colors } = useTheme();
  const id = useId().replace(/:/g, "");
  const [custom, setCustom] = useState(
    !projectColors.some((color) => color === value),
  );
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hex, setHex] = useState(value);
  const [width, setWidth] = useState(240);
  const update = (next: [number, number, number]) => {
    setHsv(next);
    const color = hsvToHex(...next);
    setHex(color);
    onChange(color);
  };
  const position = (event: GestureResponderEvent, hue: boolean) => {
    if (disabled) return;
    const { locationX, locationY } = event.nativeEvent;
    const x = Math.max(0, Math.min(1, locationX / width));
    update(
      hue
        ? [x * 359.99, hsv[1], hsv[2]]
        : [hsv[0], x, 1 - Math.max(0, Math.min(1, locationY / 144))],
    );
  };
  return (
    <View style={ui.stack}>
      <Text style={[ui.caption, { color: colors.secondary }]}>
        Цвет проекта
      </Text>
      <View style={[ui.row, { columnGap: 0, justifyContent: "space-evenly" }]}>
        {projectColors.map((color, index) => (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityLabel={`Цвет ${index + 1}: ${color}`}
            accessibilityState={{
              checked: value.toUpperCase() === color,
              selected: value.toUpperCase() === color,
              disabled,
            }}
            disabled={disabled}
            onPress={() => {
              onChange(color);
              setHex(color);
              setHsv(hexToHsv(color));
            }}
            style={{
              width: 48,
              height: 48,
              justifyContent: "center",
              alignItems: "center",
              borderWidth: value.toUpperCase() === color ? 2 : 0,
              borderRadius: 24,
              borderColor: colors.text,
            }}
          >
            <View
              style={{
                width: 30,
                height: 30,
                borderRadius: 15,
                backgroundColor: color,
              }}
            />
            {index === 2 && <TouchHint target="color" />}
          </Pressable>
        ))}
      </View>
      <Button
        label={custom ? "Скрыть палитру" : "Свой цвет"}
        disabled={disabled}
        onPress={() => setCustom(!custom)}
      />
      {custom && (
        <View style={ui.stack}>
          <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
            <View
              accessible={false}
              onStartShouldSetResponder={() => !disabled}
              onMoveShouldSetResponder={() => !disabled}
              onResponderGrant={(event) => position(event, false)}
              onResponderMove={(event) => position(event, false)}
              style={{ height: 144 }}
            >
              <Svg width="100%" height={144} pointerEvents="none">
                <Defs>
                  <LinearGradient
                    id={`${id}white`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    <Stop offset="0" stopColor="#fff" />
                    <Stop offset="1" stopColor="#fff" stopOpacity={0} />
                  </LinearGradient>
                  <LinearGradient
                    id={`${id}black`}
                    x1="0%"
                    y1="0%"
                    x2="0%"
                    y2="100%"
                  >
                    <Stop offset="0" stopColor="#000" stopOpacity={0} />
                    <Stop offset="1" stopColor="#000" />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height={144} fill={hsvToHex(hsv[0], 1, 1)} />
                <Rect width="100%" height={144} fill={`url(#${id}white)`} />
                <Rect width="100%" height={144} fill={`url(#${id}black)`} />
                <Circle
                  cx={Math.max(7, Math.min(width - 7, hsv[1] * width))}
                  cy={Math.max(7, Math.min(137, (1 - hsv[2]) * 144))}
                  r={6}
                  stroke="#fff"
                  strokeWidth={2}
                  fill="none"
                />
              </Svg>
            </View>
            <View
              accessible={false}
              onStartShouldSetResponder={() => !disabled}
              onMoveShouldSetResponder={() => !disabled}
              onResponderGrant={(event) => position(event, true)}
              onResponderMove={(event) => position(event, true)}
              style={{ minHeight: 48, justifyContent: "center" }}
            >
              <Svg width="100%" height={28} pointerEvents="none">
                <Defs>
                  <LinearGradient
                    id={`${id}hue`}
                    x1="0%"
                    y1="0%"
                    x2="100%"
                    y2="0%"
                  >
                    {[
                      "#f00",
                      "#ff0",
                      "#0f0",
                      "#0ff",
                      "#00f",
                      "#f0f",
                      "#f00",
                    ].map((color, index) => (
                      <Stop key={index} offset={index / 6} stopColor={color} />
                    ))}
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height={28} rx={8} fill={`url(#${id}hue)`} />
                <Rect
                  x={Math.max(1, Math.min(width - 5, (hsv[0] / 360) * width))}
                  y={1}
                  width={4}
                  height={26}
                  rx={2}
                  fill="none"
                  stroke="#fff"
                  strokeWidth={2}
                />
              </Svg>
            </View>
          </View>
          <View
            style={[ui.row, { columnGap: 0, justifyContent: "space-evenly" }]}
          >
            <View
              accessibilityLabel={`Предпросмотр цвета: ${value}`}
              accessible
              style={{
                width: 40,
                height: 40,
                borderRadius: 12,
                backgroundColor: value,
                borderWidth: 1,
                borderColor: colors.border,
              }}
            />
            <TextField
              value={hex}
              accessibilityLabel="Свой цвет в формате #RRGGBB"
              autoCapitalize="characters"
              autoCorrect={false}
              editable={!disabled}
              maxLength={7}
              placeholder="#RRGGBB"
              placeholderTextColor={colors.secondary}
              containerStyle={{ flex: 1 }}
              onChangeText={(text) => {
                setHex(text);
                if (/^#[0-9a-f]{6}$/i.test(text)) {
                  onChange(text.toUpperCase());
                  setHsv(hexToHsv(text));
                }
              }}
            />
          </View>
          {!/^#[0-9a-f]{6}$/i.test(hex) && (
            <Text
              accessibilityRole="alert"
              style={[ui.caption, { color: colors.danger }]}
            >
              Введите # и шесть цифр цвета. Пока выбран {value}.
            </Text>
          )}
        </View>
      )}
    </View>
  );
}
