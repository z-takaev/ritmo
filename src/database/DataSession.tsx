import {
  createContext,
  type PropsWithChildren,
  useContext,
  useState,
} from "react";
const Context = createContext<(() => void) | null>(null);
// После импорта все провайдеры читают восстановленные данные заново.
export function DataSession({ children }: PropsWithChildren) {
  const [revision, setRevision] = useState(0);
  return (
    <Context.Provider value={() => setRevision((value) => value + 1)}>
      <Session key={revision}>{children}</Session>
    </Context.Provider>
  );
}
function Session({ children }: PropsWithChildren) {
  return <>{children}</>;
}
export function useResetDataSession() {
  const reset = useContext(Context);
  if (!reset) throw new Error("Сессия данных недоступна.");
  return reset;
}
