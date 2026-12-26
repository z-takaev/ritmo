import { useCallback, useState } from "react";
import {
  createCollectionActions,
  type CollectionView,
} from "./collectionActions";

export function useOptimisticItems<
  Item extends { id: number; sortOrder?: number },
>(
  load: () => Promise<Item[]>,
  loadError: string,
  reloadCoins: () => Promise<void>,
) {
  const [view, setView] = useState<CollectionView<Item>>({
    items: [],
    loading: true,
    busy: false,
    error: null,
  });
  const [actions] = useState(() => createCollectionActions<Item>(setView));
  const reload = useCallback(
    () => actions.reload(load, loadError),
    [actions, load, loadError],
  );

  const mutate = useCallback(
    (operation: () => Promise<void>, refresh: "items" | "all" = "items") =>
      actions.runExclusive(async () => {
        await operation();
        if (refresh === "all") await Promise.all([reload(), reloadCoins()]);
        else await reload();
      }),
    [actions, reload, reloadCoins],
  );

  return {
    ...view,
    reload,
    mutate,
    getItems: actions.getItems,
    change: actions.change,
    removeItem: actions.remove,
  };
}
