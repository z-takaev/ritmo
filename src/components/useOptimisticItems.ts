import { useCallback, useRef, useState } from "react";
import {
  persistCollectionChange,
  type CollectionState,
} from "./optimisticCollection";

export function useOptimisticItems<Item>() {
  const [items, publish] = useState<Item[]>([]);
  const state = useRef<CollectionState<Item>>({ items: [], pending: false });
  const setItems = useCallback((next: Item[]) => {
    state.current.items = next;
    publish(next);
  }, []);
  const change = useCallback(
    (update: (items: Item[]) => Item[], persist: () => Promise<void>) =>
      persistCollectionChange(state.current, publish, update, persist),
    [],
  );
  return { items, setItems, state, change };
}
