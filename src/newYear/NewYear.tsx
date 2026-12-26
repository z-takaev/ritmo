import { createContext, useContext } from "react";

export const NewYearContext = createContext<{
  enabled: boolean;
  save: (enabled: boolean) => Promise<void>;
} | null>(null);

export function useNewYear() {
  return useContext(NewYearContext)?.enabled ?? false;
}
