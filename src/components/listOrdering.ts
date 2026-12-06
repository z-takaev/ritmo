export function moveListItem<Item>(
  items: readonly Item[],
  from: number,
  to: number,
): Item[] {
  if (
    !Number.isInteger(from) ||
    !Number.isInteger(to) ||
    from < 0 ||
    from >= items.length ||
    to < 0 ||
    to > items.length
  )
    throw new Error("Некорректная позиция элемента.");
  const result = [...items];
  const [moved] = result.splice(from, 1);
  result.splice(Math.min(to, result.length), 0, moved);
  return result;
}

// Заголовки (null) и элементы других групп сохраняют свои позиции.
export function moveListItemWithinGroup<Item>(
  items: readonly Item[],
  from: number,
  to: number,
  groupFor: (item: Item) => string | null,
): Item[] {
  if (!items[from]) return [...items];
  const group = groupFor(items[from]);
  if (group === null) return [...items];
  const positions = items.flatMap((item, index) =>
    groupFor(item) === group ? [index] : [],
  );
  const target = Math.max(
    0,
    positions.findLastIndex((index) => index <= to),
  );
  const reordered = moveListItem(
    positions.map((index) => items[index]),
    positions.indexOf(from),
    target,
  );
  const result = [...items];
  positions.forEach((position, index) => {
    result[position] = reordered[index];
  });
  return result;
}
