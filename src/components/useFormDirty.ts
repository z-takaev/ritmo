import { useRef } from "react";

// Снимок полей при открытии; раскрытие параметров не меняет состояние формы.
export function useFormDirty(fields: Record<string, unknown>): boolean {
  const serialized = JSON.stringify(fields);
  const initial = useRef(serialized);
  return initial.current !== serialized;
}
