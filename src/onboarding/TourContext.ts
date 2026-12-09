import {
  createContext,
  useContext,
  type ComponentRef,
  type RefObject,
} from "react";
import type { View } from "react-native";
import type { EntrySection, TourSection, TourTargetId } from "./steps";

export type TourAnchor = {
  ref: RefObject<ComponentRef<typeof View> | null>;
  focused: () => boolean;
};
export const TourContext = createContext<{
  step: number | null;
  currentSection: TourSection | null;
  sectionTour: EntrySection | null;
  startSection: (section: EntrySection) => void;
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
