import {
  persistCollectionChange,
  restoreInOrder,
  type CollectionState,
} from "./optimisticCollection";

export type CollectionView<Item> = {
  items: Item[];
  loading: boolean;
  busy: boolean;
  error: string | null;
};

type Write = () => Promise<void>;

// У каждого списка своя блокировка. Обработчики, включая отложенную отмену,
// всегда работают с последним списком, даже до следующего рендера.
export function createCollectionActions<
  Item extends { id: number; sortOrder?: number },
>(publish: (view: CollectionView<Item>) => void) {
  const state: CollectionState<Item> = { items: [], pending: false };
  let loading = true;
  let busy = false;
  let error: string | null = null;
  let generation = 0;

  function notify() {
    publish({ items: state.items, loading, busy, error });
  }

  async function reload(load: () => Promise<Item[]>, message: string) {
    if (state.pending) return;
    const request = ++generation;
    try {
      const items = await load();
      if (request !== generation) return;
      state.items = items;
      error = null;
    } catch {
      if (request !== generation) return;
      error = message;
    }
    loading = false;
    notify();
  }

  async function runExclusive(operation: Write) {
    if (busy) throw new Error("Дождитесь сохранения предыдущего изменения.");
    busy = true;
    notify();
    try {
      await operation();
    } finally {
      busy = false;
      notify();
    }
  }

  function change(update: (items: Item[]) => Item[], persist: Write) {
    return runExclusive(() => {
      // Загрузка, начатая до изменения, может завершиться уже после записи.
      generation++;
      return persistCollectionChange(state, notify, update, persist);
    });
  }

  async function remove(
    id: number,
    persist: Write,
    restore: Write,
  ): Promise<Write> {
    const removed = state.items.find((item) => item.id === id);
    if (!removed) throw new Error("Элемент недоступен.");
    await change((items) => items.filter((item) => item.id !== id), persist);
    return () => change((items) => restoreInOrder(items, removed), restore);
  }

  return { getItems: () => state.items, reload, runExclusive, change, remove };
}
