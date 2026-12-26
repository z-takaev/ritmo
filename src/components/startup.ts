import * as SplashScreen from "expo-splash-screen";

// До чтения настроек Android показывает только фон. Знак рисует Ritmo.
if (process.env.NODE_ENV === "production")
  SplashScreen.setOptions({ duration: 0 });
void SplashScreen.preventAutoHideAsync().catch(() => {});
let hidden = false;
export function startupPending(): boolean {
  return !hidden;
}
export function hideStartupSplash(): void {
  if (hidden) return;
  hidden = true;
  void SplashScreen.hideAsync().catch(() => {
    hidden = false;
  });
}
