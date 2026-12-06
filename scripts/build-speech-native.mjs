import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const [target, ndk, api = "24"] = process.argv.slice(2);
const targets = {
  "aarch64-linux-android": "aarch64-linux-android",
  "x86_64-linux-android": "x86_64-linux-android",
  "armv7-linux-androideabi": "armv7a-linux-androideabi",
  "i686-linux-android": "i686-linux-android",
};
if (!targets[target] || !ndk)
  throw new Error("Укажите Android Rust target и путь NDK.");
const localCargo = path.join(root, ".tooling/rust/cargo/bin/cargo");
const cargo = existsSync(localCargo) ? localCargo : "cargo";
const host = process.platform === "darwin" ? "darwin-x86_64" : "linux-x86_64";
const linker = path.join(
  ndk,
  "toolchains/llvm/prebuilt",
  host,
  "bin",
  `${targets[target]}${api || "24"}-clang`,
);
if (!existsSync(linker)) throw new Error(`Не найден NDK linker: ${linker}`);
const moduleRoot = path.join(root, "modules/ritmo-speech");
const env = {
  ...process.env,
  ...(target === "armv7-linux-androideabi"
    ? { RUSTFLAGS: `${process.env.RUSTFLAGS || ""} -C target-feature=+neon` }
    : {}),
  ...(existsSync(localCargo)
    ? {
        CARGO_HOME: path.join(root, ".tooling/rust/cargo"),
        RUSTUP_HOME: path.join(root, ".tooling/rust/rustup"),
      }
    : {}),
  [`CARGO_TARGET_${target.toUpperCase().replaceAll("-", "_")}_LINKER`]: linker,
};
const result = spawnSync(
  cargo,
  [
    "+1.94.0",
    "build",
    "--offline",
    "--locked",
    "--release",
    "--features",
    "c-api",
    "--target",
    target,
    "--manifest-path",
    path.join(moduleRoot, "vendor/tinyasr/Cargo.toml"),
    "--target-dir",
    path.join(moduleRoot, "android/build/rust"),
  ],
  { cwd: root, env, stdio: "inherit" },
);
if (result.error)
  throw new Error(
    "Нужен Rust 1.94.0 с Android targets. См. modules/ritmo-speech/README.md.",
    { cause: result.error },
  );
process.exit(result.status ?? 1);
