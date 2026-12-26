import { useFocusEffect } from "@react-navigation/native";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import {
  AccessibilityInfo,
  Alert,
  AppState,
  View,
  useWindowDimensions,
} from "react-native";
import type { Task } from "../tasks/model";
import {
  effectiveMatrixQuadrant,
  matrixDropTarget,
  matrixGroupLabel,
  matrixQuadrants,
  type DropBounds,
  type MatrixDropTarget,
  type MatrixGroup,
  type MatrixQuadrant,
} from "./model";
import type { MatrixDragHandlers, MatrixDragPoint } from "./MatrixTaskRow";

type MatrixView = ComponentRef<typeof View>;
type DragState = {
  task: Task;
  x: number;
  y: number;
  target: MatrixQuadrant | null;
};
function measure(view: MatrixView | null): Promise<DropBounds | null> {
  if (!view) return Promise.resolve(null);
  return new Promise((resolve) =>
    view.measureInWindow((x, y, width, height) =>
      resolve({ x, y, width, height }),
    ),
  );
}

export function useMatrixDrag(
  disabled: boolean,
  moveToMatrix: (id: number, quadrant: MatrixGroup) => Promise<void>,
) {
  const { width, height, fontScale } = useWindowDimensions();
  const [drag, setDrag] = useState<DragState | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const root = useRef<MatrixView>(null);
  const cells = useRef<Partial<Record<MatrixQuadrant, MatrixView | null>>>({});
  const targets = useRef<MatrixDropTarget[]>([]);
  const origin = useRef({ x: 0, y: 0, width: 0, height: 0 });
  const measurement = useRef(0);
  const cancel = useCallback(() => {
    dragRef.current = null;
    setDrag(null);
  }, []);
  const measureTargets = useCallback(async () => {
    const request = ++measurement.current;
    const [frame, ...bounds] = await Promise.all([
      measure(root.current),
      ...matrixQuadrants.map((item) =>
        measure(cells.current[item.value] ?? null),
      ),
    ]);
    if (request !== measurement.current || !frame) return;
    origin.current = frame;
    targets.current = bounds.flatMap((bound, index) => {
      if (!bound) return [];
      const x = Math.max(bound.x, frame.x),
        y = Math.max(bound.y, frame.y);
      return [
        {
          quadrant: matrixQuadrants[index].value,
          x,
          y,
          width: Math.max(
            0,
            Math.min(bound.x + bound.width, frame.x + frame.width) - x,
          ),
          height: Math.max(
            0,
            Math.min(bound.y + bound.height, frame.y + frame.height) - y,
          ),
        },
      ];
    });
  }, []);
  useFocusEffect(
    useCallback(() => {
      void measureTargets();
      return () => {
        measurement.current++;
        targets.current = [];
        cancel();
      };
    }, [cancel, measureTargets]),
  );
  useEffect(() => {
    cancel();
    targets.current = [];
    void measureTargets();
  }, [width, height, fontScale, cancel, measureTargets]);
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state !== "active") cancel();
    });
    return () => listener.remove();
  }, [cancel]);
  const move = useCallback(
    (task: Task, quadrant: MatrixQuadrant) => {
      if (effectiveMatrixQuadrant(task.matrixQuadrant) === quadrant) return;
      void moveToMatrix(task.id, quadrant)
        .then(() => {
          AccessibilityInfo.announceForAccessibility(
            `Задача перемещена: ${matrixGroupLabel(quadrant)}`,
          );
        })
        .catch((reason: unknown) =>
          Alert.alert(
            "Не удалось переместить",
            reason instanceof Error ? reason.message : "Повторите попытку.",
          ),
        );
    },
    [moveToMatrix],
  );
  const handlers = useMemo<MatrixDragHandlers>(() => {
    const update = (point: MatrixDragPoint) => {
      if (!dragRef.current) return;
      const target = matrixDropTarget(
        targets.current,
        point.absoluteX,
        point.absoluteY,
      );
      const next = {
        ...dragRef.current,
        x: point.absoluteX,
        y: point.absoluteY,
        target,
      };
      dragRef.current = next;
      setDrag(next);
    };
    return {
      start: (task, point) => {
        if (disabled) return;
        dragRef.current = {
          task,
          x: point.absoluteX,
          y: point.absoluteY,
          target: null,
        };
        update(point);
        void measureTargets();
      },
      update,
      end: (point) => {
        const current = dragRef.current;
        const target = matrixDropTarget(
          targets.current,
          point.absoluteX,
          point.absoluteY,
        );
        cancel();
        if (current && target && !disabled) move(current.task, target);
      },
      cancel,
    };
  }, [cancel, disabled, measureTargets, move]);
  return { drag, root, cells, origin, measureTargets, handlers, cancel };
}
