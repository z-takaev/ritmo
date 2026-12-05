import { createContext, useContext } from "react";

export type DragActivation = {
  onLongPress?: () => void;
  onPressOut?: () => void;
  delayLongPress?: number;
};
export const DragActivationContext = createContext<DragActivation>({});
export const DragInteractionContext = createContext(false);
export const useDragActivation = () => useContext(DragActivationContext);
export const useDragInteraction = () => useContext(DragInteractionContext);
