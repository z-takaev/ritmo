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
