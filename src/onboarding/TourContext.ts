import {
  createContext,
  useContext,
  type ComponentRef,
  type RefObject,
} from "react";
import type { View } from "react-native";
import type { TourTargetId } from "./steps";

export type TourAnchor = {
  ref: RefObject<ComponentRef<typeof View> | null>;
  focused: () => boolean;
};
export const TourContext = createContext<{
  step: number | null;
  start: () => void;
  register: (id: TourTargetId, anchor: TourAnchor) => () => void;
} | null>(null);

export function useOptionalTour() {
  return useContext(TourContext);
}
export function useTour() {
  const context = useOptionalTour();
  if (!context) throw new Error("Тур по приложению недоступен.");
  return context;
}
