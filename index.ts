import { AppRegistry } from "react-native";
import { handleWidget } from "./src/widgets/bridge";
import { registerRootComponent } from "expo";

import App from "./App";

// registerRootComponent calls AppRegistry.registerComponent('main', () => App);
// It also ensures that whether you load the app in Expo Go or in a native build,
// the environment is set up appropriately
AppRegistry.registerHeadlessTask("RitmoWidget", () => handleWidget);
registerRootComponent(App);
