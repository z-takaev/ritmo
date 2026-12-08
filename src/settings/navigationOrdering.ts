import { moveListItem } from "../components/listOrdering";

export type NavigationRowLayout = { y: number; height: number };

export function navigationDragPreview<Name extends string>(
  names: readonly Name[],
  layouts: Readonly<Record<string, NavigationRowLayout>>,
  name: Name,
  distance: number,
) {
  const from = names.indexOf(name);
  const origin = layouts[name];
  if (from < 0 || !origin || names.some((entry) => !layouts[entry]))
    return null;
  const first = Math.min(...names.map((entry) => layouts[entry].y));
  const bottom = Math.max(
    ...names.map((entry) => layouts[entry].y + layouts[entry].height),
  );
  const translation = Math.max(
    first - origin.y,
    Math.min(distance, bottom - origin.y - origin.height),
  );
  let to = from;
  if (distance > 0) {
    const movingBottom = origin.y + origin.height + distance;
    for (let index = from + 1; index < names.length; index++) {
      const row = layouts[names[index]];
      if (movingBottom >= row.y + row.height / 2) to = index;
    }
  } else if (distance < 0) {
    const movingTop = origin.y + distance;
    for (let index = from - 1; index >= 0; index--) {
      const row = layouts[names[index]];
      if (movingTop <= row.y + row.height / 2) to = index;
    }
  }
  const order = moveListItem(names, from, to);
  const offsets: Record<string, number> = {};
  let top = first;
  let placeholderTop = origin.y;
  for (const entry of order) {
    offsets[entry] = top - layouts[entry].y;
    if (entry === name) placeholderTop = top;
    top += layouts[entry].height;
  }
  return { order, offsets, translation, placeholderTop, height: origin.height };
}
