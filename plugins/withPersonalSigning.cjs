const { withAppBuildGradle } = require("expo/config-plugins");
module.exports = (config) =>
  withAppBuildGradle(config, (mod) => {
    let source = mod.modResults.contents;
    if (source.includes("// Ritmo personal signing")) return mod;
    if (!source.includes("signingConfigs {"))
      throw new Error("Не найден раздел подписи Android.");
    source = source.replace(
      "signingConfigs {",
      `signingConfigs {
        // Ritmo personal signing: secrets stay in project-local ignored tooling.
        personal {
            storeFile file(System.getenv("RITMO_STORE_FILE") ?: "missing-personal-key.jks")
            storePassword System.getenv("RITMO_STORE_PASSWORD") ?: ""
            keyAlias "ritmo"
            keyPassword System.getenv("RITMO_KEY_PASSWORD") ?: ""
        }`,
    );
    const release = /(release\s*\{[\s\S]*?)signingConfig signingConfigs.debug/;
    if (!release.test(source))
      throw new Error("Не найдена конфигурация release-подписи Android.");
    mod.modResults.contents = source.replace(
      release,
      "$1signingConfig signingConfigs.personal",
    );
    return mod;
  });
