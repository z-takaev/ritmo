// Settings glyph: Lucide (ISC), see licenses/lucide.txt.
import Svg, { Circle, Path, Rect } from "react-native-svg";

export type AppIconName =
  | "matrix"
  | "play"
  | "edit"
  | "trash"
  | "previous"
  | "next"
  | "projects"
  | "text"
  | "check"
  | "info"
  | "menu"
  | "search"
  | "microphone"
  | "stop"
  | "today"
  | "calendar"
  | "habits"
  | "goals"
  | "profile"
  | "tasks"
  | "add"
  | "minus"
  | "expand"
  | "collapse"
  | "close"
  | "coins"
  | "gift"
  | "settings"
  | "bell"
  | "streak"
  | "reorder";

export function AppIcon({
  name,
  color,
  size = 24,
}: {
  name: AppIconName;
  color: string;
  size?: number;
}) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
    >
      {name === "matrix" && (
        <>
          <Rect x={3} y={3} width={18} height={18} rx={3} />
          <Path d="M12 3v18M3 12h18" />
        </>
      )}
      {name === "play" && <Path d="m9 5 11 7-11 7Z" />}
      {name === "edit" && (
        <Path d="m15 4 5 5M4 20l5-1L21 7a2.1 2.1 0 0 0-5-5L4 14Z" />
      )}
      {name === "trash" && (
        <Path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
      )}
      {name === "previous" && <Path d="m14 6-6 6 6 6" />}
      {name === "next" && <Path d="m10 6 6 6-6 6" />}
      {name === "projects" && (
        <Path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" />
      )}
      {name === "text" && (
        <>
          <Path d="M4 5h16M12 5v15M8 20h8M4 5v3M20 5v3" />
        </>
      )}
      {name === "check" && <Path d="m5 12 4 4L19 6" />}
      {name === "info" && (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M12 11v6M12 7h.01" />
        </>
      )}
      {name === "today" && (
        <>
          <Rect x={3.5} y={5} width={17} height={16} rx={4} />
          <Path d="M7.5 3v4M16.5 3v4M4 10h16" />
          <Path d="m8 15 2.5 2.5 5-5" />
        </>
      )}
      {name === "calendar" && (
        <>
          <Rect x={3.5} y={5} width={17} height={16} rx={4} />
          <Path d="M7.5 3v4M16.5 3v4M4 10h16M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01M16 17.5h.01" />
        </>
      )}
      {name === "habits" && (
        <>
          <Path d="M19.5 9A8 8 0 0 0 5 6.5L3 9m0 0V4m0 5h5M4.5 15A8 8 0 0 0 19 17.5l2-2.5m0 0v5m0-5h-5" />
          <Circle cx={12} cy={12} r={2} fill={color} stroke="none" />
        </>
      )}
      {name === "goals" && (
        <>
          <Path d="M20.5 11A8.5 8.5 0 1 1 13 3.5M16.5 11.5a4.5 4.5 0 1 1-4-4" />
          <Path d="m12 12 8-8m-4 0h4v4" />
          <Circle cx={12} cy={12} r={1} fill={color} stroke="none" />
        </>
      )}
      {name === "profile" && (
        <>
          <Circle cx={12} cy={8} r={4} />
          <Path d="M4 21v-2a8 8 0 0 1 16 0v2" />
        </>
      )}
      {name === "tasks" && (
        <>
          <Path d="M7 3h11a3 3 0 0 1 3 3v11" />
          <Rect x={3} y={6} width={15} height={15} rx={3} />
          <Path d="m6 11 1 1 2-2m2 1h4m-9 6 1 1 2-2m2 1h4" />
        </>
      )}
      {name === "reorder" && (
        <>
          {[8, 12, 16].map((cy) =>
            [9, 15].map((cx) => (
              <Circle
                key={`${cx}:${cy}`}
                cx={cx}
                cy={cy}
                r={1.2}
                fill={color}
                stroke="none"
              />
            )),
          )}
        </>
      )}
      {name === "menu" && <Path d="M4 6h16M4 12h16M4 18h16" />}
      {name === "microphone" && (
        <>
          <Rect x={9} y={2} width={6} height={13} rx={3} />
          <Path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
        </>
      )}
      {name === "stop" && (
        <Rect
          x={6}
          y={6}
          width={12}
          height={12}
          rx={2}
          fill={color}
          stroke="none"
        />
      )}
      {name === "search" && (
        <>
          <Circle cx={10.5} cy={10.5} r={6.5} />
          <Path d="m16 16 5 5" />
        </>
      )}
      {name === "add" && <Path d="M12 5v14M5 12h14" />}
      {name === "minus" && <Path d="M5 12h14" />}
      {name === "expand" && <Path d="m6 9 6 6 6-6" />}
      {name === "collapse" && <Path d="m6 15 6-6 6 6" />}
      {name === "close" && <Path d="m7 7 10 10M17 7 7 17" />}
      {name === "gift" && (
        <>
          <Rect x={3} y={8} width={18} height={4} rx={1} />
          <Path d="M5 12v9h14v-9M12 8v13M12 8H8a3 3 0 1 1 3-3l1 3Zm0 0h4a3 3 0 1 0-3-3l-1 3Z" />
        </>
      )}
      {name === "coins" && (
        <>
          <Circle cx={10} cy={10} r={7} />
          <Path d="M16 7a7 7 0 1 1-9 9M10 7v6m-2-5h3a1 1 0 0 1 0 2H9a1 1 0 0 0 0 2h3" />
        </>
      )}
      {name === "bell" && (
        <>
          <Path d="M3 18h18l-3-4V9a6 6 0 0 0-12 0v5l-3 4ZM10 22h4" />
        </>
      )}
      {name === "streak" && (
        <Path d="M13 3c1 4-3 5-2 8 1-1 2-2 2-3 3 2 5 5 5 8a6 6 0 0 1-12 0c0-4 4-6 7-13Z" />
      )}
      {name === "settings" && (
        <>
          <Path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915" />
          <Circle cx={12} cy={12} r={3} />
        </>
      )}
    </Svg>
  );
}
