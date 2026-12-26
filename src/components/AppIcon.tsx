// Settings glyph: Lucide (ISC), see licenses/lucide.txt.
import Svg, { Circle, Path, Rect } from "react-native-svg";

export type AppIconName =
  | "tabs"
  | "export"
  | "import"
  | "matrix"
  | "help"
  | "idea"
  | "heart"
  | "activity"
  | "book"
  | "leaf"
  | "home"
  | "ban"
  | "pause"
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
  | "clock"
  | "checklist"
  | "coins"
  | "level"
  | "gift"
  | "trophy"
  | "shoppingBag"
  | "settings"
  | "repeat"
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
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      accessible={false}
    >
      {name === "tabs" && (
        <>
          <Rect x={3} y={4} width={18} height={16} rx={3} />
          <Path d="M3 14h18M9 14v6m6-6v6" />
        </>
      )}
      {(name === "export" || name === "import") && (
        <>
          <Path d="M3 15v4q0 2 2 2h14q2 0 2-2v-4" />
          <Path
            d={
              name === "export"
                ? "M12 15V3m-5 5 5-5 5 5"
                : "M12 3v12m-5-5 5 5 5-5"
            }
          />
        </>
      )}
      {name === "matrix" && (
        <>
          <Rect x={3} y={3} width={18} height={18} rx={3} />
          <Path d="M12 3v18M3 12h18" />
        </>
      )}
      {name === "help" && (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1-1.5 2M12 16.5h.01" />
        </>
      )}
      {name === "idea" && (
        <Path d="M9 16c0-3-3.5-3.7-3.5-7.5a6.5 6.5 0 1 1 13 0C18.5 12.3 15 13 15 16ZM9.5 19h5M11 22h2" />
      )}
      {name === "heart" && <Path d="M12 21 4 13C-2 6 7 0 12 6c5-6 14 0 8 7Z" />}
      {name === "activity" && <Path d="M2 12h5l3-9 4 18 3-9h5" />}
      {name === "book" && (
        <Path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" />
      )}
      {name === "leaf" && (
        <Path d="M5 18C-1 5 14 7 21 3c0 11-2 19-16 15ZM3 21l12-10" />
      )}
      {name === "home" && <Path d="M3 10l9-8 9 8v11h-6v-8H9v8H3Z" />}
      {name === "ban" && (
        <>
          <Circle cx={12} cy={12} r={9} />
          <Path d="m5.64 5.64 12.72 12.72" />
        </>
      )}
      {name === "pause" && <Path d="M8 5v14M16 5v14" />}
      {name === "play" && <Path d="m9 5 11 7-11 7Z" />}
      {name === "edit" && (
        <Path d="m15 4 5 5M4 20l5-1L21 7a2.1 2.1 0 0 0-5-5L4 14Z" />
      )}
      {name === "trash" && (
        <Path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7" />
      )}
      {name === "previous" && <Path d="M15 6l-6 6 6 6" />}
      {name === "next" && <Path d="M9 6l6 6-6 6" />}
      {name === "projects" && (
        <Path d="M3 6q0-2 2-2h5l3 3h6q2 0 2 2v9q0 2-2 2H5q-2 0-2-2z" />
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
        <Path d="M6 4h12q3 0 3 3v11q0 3-3 3H6q-3 0-3-3V7q0-3 3-3M7 2v4M17 2v4M3 9h18M8 15l3 3 5-6" />
      )}
      {name === "calendar" && (
        <Path d="M6 4h12q3 0 3 3v11q0 3-3 3H6q-3 0-3-3V7q0-3 3-3M7 2v4M17 2v4M3 9h18M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01M16 17h.01" />
      )}
      {name === "habits" && (
        <>
          <Path d="M3 11a9 9 0 0 1 16-5l2 3m0-5v5h-5M21 13a9 9 0 0 1-16 5l-2-3m0 5v-5h5" />
          <Circle cx={12} cy={12} r={2} fill={color} stroke="none" />
        </>
      )}
      {name === "goals" && (
        <Path d="M21 11a9 9 0 1 1-8-8M17 12a5 5 0 1 1-5-5M12 12l9-10M17 3v4h5" />
      )}
      {name === "profile" && (
        <>
          <Circle cx={12} cy={7} r={4} />
          <Path d="M4 21q0-7 8-7t8 7" />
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
      {name === "menu" && <Path d="M3 6h18M3 12h18M3 18h18" />}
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
      {name === "trophy" && (
        <Path d="M6 3h12v6a6 6 0 0 1-12 0ZM6 5H2v1a6 6 0 0 0 5 6M18 5h4v1a6 6 0 0 1-5 6M12 15v6M7 21h10" />
      )}
      {name === "shoppingBag" && (
        <Path d="M5 7h14l1.5 12q.25 2-2 2h-13q-2.25 0-2-2ZM8.5 10V6a3.5 3.5 0 0 1 7 0v4" />
      )}
      {name === "gift" && (
        <>
          <Rect x={3} y={8} width={18} height={4} rx={1} />
          <Path d="M5 12v9h14v-9M12 8v13M12 8H8a3 3 0 1 1 3-3l1 3Zm0 0h4a3 3 0 1 0-3-3l-1 3Z" />
        </>
      )}
      {name === "level" && (
        <Path
          d="M14.5 2 3.5 14h7.8L9.5 22l11-12h-7.8Z"
          fill={color}
          fillOpacity={0.16}
        />
      )}
      {name === "coins" && (
        <>
          <Circle cx={12} cy={12} r={10} />
          <Path d="M12 6l4 6-4 6-4-6z" />
        </>
      )}
      {name === "clock" && (
        <>
          <Circle cx={12} cy={12} r={10} />
          <Path d="M12 6v6l4 2" />
        </>
      )}
      {name === "checklist" && (
        <Path d="M9 6h12M9 12h12M9 18h12M2 5l2 2 2-3M2 11l2 2 2-3M2 17l2 2 2-3" />
      )}
      {name === "repeat" && (
        <Path d="M17 2l4 4-4 4M21 6H7a4 4 0 0 0-4 4v2m4 10-4-4 4-4M3 18h14a4 4 0 0 0 4-4v-2" />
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
