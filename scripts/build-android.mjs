import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
  copyFileSync,
  chmodSync,
} from "node:fs";
import { randomBytes, createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tooling = path.join(root, ".tooling");
const jdkRoot = path.join(tooling, "jdk");
const localJdk = existsSync(jdkRoot)
  ? readdirSync(jdkRoot)
      .map((name) => path.join(jdkRoot, name, "Contents", "Home"))
      .find((value) => existsSync(path.join(value, "bin", "java")))
  : undefined;
const javaHome = process.env.JAVA_HOME || localJdk;
const sdk =
  process.env.ANDROID_HOME ||
  process.env.ANDROID_SDK_ROOT ||
  path.join(tooling, "android-sdk");
if (
  !javaHome ||
  !existsSync(path.join(javaHome, "bin", "java")) ||
  !existsSync(path.join(sdk, "platforms"))
) {
  throw new Error(
    "Нужны JDK и Android SDK. Укажите JAVA_HOME/ANDROID_HOME или установите их в .tooling проекта.",
  );
}
const signingDir = path.join(tooling, "signing");
const credentialsFile = path.join(signingDir, "credentials.json");
mkdirSync(signingDir, { recursive: true });
for (const directory of ["gradle", "android-user", "java-user"])
  mkdirSync(path.join(tooling, directory), { recursive: true });
mkdirSync(path.join(root, ".tmp", "java"), { recursive: true });
let credentials;
if (existsSync(credentialsFile))
  credentials = JSON.parse(readFileSync(credentialsFile, "utf8"));
else {
  credentials = { password: randomBytes(32).toString("hex") };
  writeFileSync(credentialsFile, JSON.stringify(credentials), { mode: 0o600 });
}
const keyFile = path.join(signingDir, "ritmo-personal.jks");
const env = {
  ...process.env,
  JAVA_HOME: javaHome,
  ANDROID_HOME: sdk,
  ANDROID_SDK_ROOT: sdk,
  ANDROID_USER_HOME: path.join(tooling, "android-user"),
  GRADLE_USER_HOME: path.join(tooling, "gradle"),
  JAVA_TOOL_OPTIONS: `${process.env.JAVA_TOOL_OPTIONS || ""} -Duser.home=${path.join(tooling, "java-user")} -Djava.io.tmpdir=${path.join(root, ".tmp", "java")}`,
  PATH: `${path.join(javaHome, "bin")}:${process.env.PATH}`,
  EXPO_NO_TELEMETRY: "1",
  __UNSAFE_EXPO_HOME_DIRECTORY: path.join(root, ".expo-home"),
  npm_config_cache: path.join(root, ".tmp", "npm-cache"),
  RITMO_STORE_FILE: keyFile,
  RITMO_STORE_PASSWORD: credentials.password,
  RITMO_KEY_PASSWORD: credentials.password,
};
function run(command, args, cwd = root) {
  const result = spawnSync(command, args, { cwd, env, stdio: "inherit" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
if (!existsSync(keyFile))
  run(path.join(javaHome, "bin", "keytool"), [
    "-genkeypair",
    "-keystore",
    keyFile,
    "-storetype",
    "PKCS12",
    "-storepass:env",
    "RITMO_STORE_PASSWORD",
    "-keypass:env",
    "RITMO_KEY_PASSWORD",
    "-alias",
    "ritmo",
    "-keyalg",
    "RSA",
    "-keysize",
    "2048",
    "-validity",
    "10000",
    "-dname",
    "CN=Ritmo Personal, O=Ritmo",
  ]);
chmodSync(keyFile, 0o600);
run(process.execPath, [
  path.join(root, "node_modules", "expo", "bin", "cli"),
  "prebuild",
  "--platform",
  "android",
  "--no-install",
]);
// Keep the full approved mark inside Android's circular adaptive mask.
for (const name of ["ic_launcher.xml", "ic_launcher_round.xml"]) {
  const filename = path.join(
    root,
    "android",
    "app",
    "src",
    "main",
    "res",
    "mipmap-anydpi-v26",
    name,
  );
  if (existsSync(filename)) {
    const xml = readFileSync(filename, "utf8");
    writeFileSync(
      filename,
      xml.replace(
        '<foreground android:drawable="@mipmap/ic_launcher_foreground"/>',
        '<foreground><inset android:drawable="@mipmap/ic_launcher_foreground" android:inset="8%"/></foreground>',
      ),
    );
  }
}
writeFileSync(
  path.join(root, "android", "local.properties"),
  `sdk.dir=${sdk}\n`,
);
run(
  "./gradlew",
  [
    ":app:assembleRelease",
    "--no-daemon",
    "--max-workers=2",
    "-PreactNativeArchitectures=arm64-v8a",
    "-Dorg.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=1g",
  ],
  path.join(root, "android"),
);
const source = path.join(
  root,
  "android",
  "app",
  "build",
  "outputs",
  "apk",
  "release",
  "app-release.apk",
);
const output = path.join(root, "releases");
mkdirSync(output, { recursive: true });
const version = JSON.parse(readFileSync(path.join(root, "app.json"), "utf8"))
  .expo.version;
const apk = path.join(output, `ritmo-${version}-arm64.apk`);
copyFileSync(source, apk);
const checksum = createHash("sha256").update(readFileSync(apk)).digest("hex");
writeFileSync(`${apk}.sha256`, `${checksum}  ${path.basename(apk)}\n`);
console.log(`APK: ${apk}\nSHA-256: ${checksum}`);
