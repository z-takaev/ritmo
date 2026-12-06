import { useEffect, useRef, useState } from "react";
import { Animated, Easing } from "react-native";
import { useReducedNavigationMotion } from "../navigation/motion";

export function useAnimatedBalance(balance: number, ready: boolean): number {
  const reducedMotion = useReducedNavigationMotion();
  const animation = useRef(new Animated.Value(balance)).current;
  const current = useRef(balance);
  const initialized = useRef(false);
  const [displayed, setDisplayed] = useState(balance);

  useEffect(() => {
    const listener = animation.addListener(({ value }) => {
      current.current = value;
      setDisplayed(Math.round(value));
    });
    return () => animation.removeListener(listener);
  }, [animation]);

  useEffect(() => {
    animation.stopAnimation();
    if (!ready) return;
    if (!initialized.current || reducedMotion) {
      initialized.current = true;
      current.current = balance;
      animation.setValue(balance);
      setDisplayed(balance);
      return;
    }
    animation.setValue(current.current);
    // CountUp-style: быстрый старт с плавным замедлением до точного целого.
    const transition = Animated.timing(animation, {
      toValue: balance,
      duration: 850,
      easing: Easing.out(Easing.exp),
      useNativeDriver: false,
    });
    transition.start(({ finished }) => {
      if (finished) {
        current.current = balance;
        setDisplayed(balance);
      }
    });
    return () => transition.stop();
  }, [animation, balance, ready, reducedMotion]);

  return displayed;
}
