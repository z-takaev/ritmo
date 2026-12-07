import {
  createContext,
  useContext,
  useState,
  type PropsWithChildren,
} from "react";
import { localDate } from "../tasks/dates";

const Context = createContext<{
  selectedDate: string;
  setSelectedDate: (date: string) => void;
} | null>(null);

export function TaskDateProvider({ children }: PropsWithChildren) {
  const [selectedDate, setSelectedDate] = useState(localDate);
  return (
    <Context.Provider value={{ selectedDate, setSelectedDate }}>
      {children}
    </Context.Provider>
  );
}

export function useTaskDate() {
  const context = useContext(Context);
  if (!context) throw new Error("Дата задач недоступна.");
  return context;
}
