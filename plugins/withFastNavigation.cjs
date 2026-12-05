const { withDangerousMod } = require("expo/config-plugins");
const { mkdir, writeFile } = require("node:fs/promises");
const path = require("node:path");

// animationDuration у native-stack не управляет Android-переходами.
// Ресурсы приложения переопределяют длительность переходов react-native-screens.
module.exports = (config) =>
  withDangerousMod(config, [
    "android",
    async (mod) => {
      const resources = path.join(
        mod.modRequest.platformProjectRoot,
        "app/src/main/res",
      );
      const animations = {
        rns_slide_in_from_right: ["X", "100%", "0%"],
        rns_slide_out_to_left: ["X", "0%", "-100%"],
        rns_slide_in_from_left: ["X", "-100%", "0%"],
        rns_slide_out_to_right: ["X", "0%", "100%"],
        rns_slide_in_from_bottom: ["Y", "100%", "0%"],
        rns_slide_out_to_bottom: ["Y", "0%", "100%"],
      };
      await mkdir(path.join(resources, "anim"), { recursive: true });
      await mkdir(path.join(resources, "interpolator"), { recursive: true });
      await writeFile(
        path.join(resources, "interpolator/ritmo_navigation.xml"),
        `<?xml version="1.0" encoding="utf-8"?>
<pathInterpolator xmlns:android="http://schemas.android.com/apk/res/android"
    android:controlX1="0.215" android:controlY1="0.61"
    android:controlX2="0.355" android:controlY2="1" />
`,
      );
      for (const [name, [axis, from, to]] of Object.entries(animations)) {
        await writeFile(
          path.join(resources, `anim/${name}.xml`),
          `<?xml version="1.0" encoding="utf-8"?>
<translate xmlns:android="http://schemas.android.com/apk/res/android"
    android:duration="130"
    android:interpolator="@interpolator/ritmo_navigation"
    android:from${axis}Delta="${from}" android:to${axis}Delta="${to}" />
`,
        );
      }
      await writeFile(
        path.join(resources, "anim/rns_no_animation_medium.xml"),
        `<?xml version="1.0" encoding="utf-8"?>
<alpha xmlns:android="http://schemas.android.com/apk/res/android"
    android:duration="130" android:fromAlpha="1" android:toAlpha="1" />
`,
      );
      return mod;
    },
  ]);
