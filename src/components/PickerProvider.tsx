import { BlurTargetView } from "expo-blur";
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type PropsWithChildren,
} from "react";
import { Keyboard, Modal, View } from "react-native";
import { BottomSheet } from "./BottomSheet";
import { DatePicker } from "./DatePicker";
import { TimePicker } from "./TimePicker";

type DateRequest = {
  kind: "date";
  title: string;
  value: string;
  onSelect: (date: string) => void;
};
type TimeRequest = {
  kind: "time";
  value: string | null;
  onSelect: (time: string | null) => void;
};
type Pickers = {
  chooseDate: (
    value: string,
    onSelect: DateRequest["onSelect"],
    title?: string,
  ) => void;
  chooseTime: (value: string | null, onSelect: TimeRequest["onSelect"]) => void;
};
const PickerContext = createContext<Pickers | null>(null);

export function usePickers() {
  const pickers = useContext(PickerContext);
  if (!pickers) throw new Error("PickerProvider отсутствует.");
  return pickers;
}

export function PickerProvider({ children }: PropsWithChildren) {
  const target = useRef<ComponentRef<typeof View>>(null);
  const [request, setRequest] = useState<DateRequest | TimeRequest | null>(
    null,
  );
  const pickers = useMemo<Pickers>(
    () => ({
      chooseDate(value, onSelect, title = "Выбрать дату") {
        Keyboard.dismiss();
        setRequest({ kind: "date", value, onSelect, title });
      },
      chooseTime(value, onSelect) {
        Keyboard.dismiss();
        setRequest({ kind: "time", value, onSelect });
      },
    }),
    [],
  );
  const close = () => setRequest(null);
  return (
    <PickerContext.Provider value={pickers}>
      <BlurTargetView ref={target} style={{ flex: 1 }}>
        {children}
      </BlurTargetView>
      {request && (
        <Modal
          transparent
          statusBarTranslucent
          navigationBarTranslucent
          onRequestClose={close}
        >
          {request.kind === "date" ? (
            <BottomSheet
              title={request.title}
              icon="calendar"
              onClose={close}
              blurTarget={target}
            >
              <DatePicker
                value={request.value}
                disabled={false}
                clearLabel={null}
                onSelect={(date) => {
                  if (!date) return;
                  close();
                  request.onSelect(date);
                }}
              />
            </BottomSheet>
          ) : (
            <TimePicker
              value={request.value}
              onClose={close}
              blurTarget={target}
              onSelect={(time) => {
                close();
                request.onSelect(time);
              }}
            />
          )}
        </Modal>
      )}
    </PickerContext.Provider>
  );
}
