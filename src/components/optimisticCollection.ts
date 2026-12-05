export type CollectionState<Item> = { items: Item[]; pending: boolean };

// Сохраняем снимок до изменения и откатываем только при ошибке записи.
// Во время записи загрузчик не должен заменять этот список старым снимком БД.
export async function persistCollectionChange<Item>(
  state: CollectionState<Item>,
  publish: (items: Item[]) => void,
  update: (items: Item[]) => Item[],
  persist: () => Promise<void>,
): Promise<void> {
  if (state.pending)
    throw new Error("Дождитесь сохранения предыдущего изменения.");
  const before = state.items;
  const next = update(before);
  state.pending = true;
  state.items = next;
  publish(state.items);
  try {
    await persist();
  } catch (error) {
    state.items = before;
    publish(before);
    throw error;
  } finally {
    state.pending = false;
  }
}

export function restoreInOrder<Item extends { id: number; sortOrder?: number }>(
  items: Item[],
  restored: Item,
): Item[] {
  if (items.some((item) => item.id === restored.id)) return items;
  return [...items, restored].sort(
    (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.id - b.id,
  );
}
