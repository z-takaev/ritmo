import * as SplashScreen from "expo-splash-screen";

// Не скрывать логотип, пока данные и первый экран не готовы.
void SplashScreen.preventAutoHideAsync().catch(() => {});
let hidden = false;
export function hideStartupSplash(): void {
  if (hidden) return;
  hidden = true;
  void SplashScreen.hideAsync().catch(() => {
    hidden = false;
  });
}
