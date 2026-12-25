import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'bun-canary',
  version: '1.5.0-canary.20261225.1',
  revision: 0,
  arch: ['aarch64', 'x86_64'],
  heavy_build: true,
  auto_update: true,
  update_strategy: 'npm',
  update_config: {
    package: 'bun',
    tag: 'canary',
    prerelease: true,
    update_source_ref: true,
  },
  section: 'devel',
  interface: 'cli',
  tags: ['devel::runtime', 'interface::commandline', 'role::program', 'implemented-in::zig'],
  description:
    'Incredibly fast JavaScript runtime, bundler, test runner, and package manager (Canary)\n Bun is an all-in-one JavaScript runtime & toolkit designed for speed, complete with a bundler, test runner, and Node.js-compatible package manager.\n This package tracks the upstream Bun canary channel.',
  license: 'MIT',
  homepage: 'https://bun.com',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://github.com/oven-sh/bun.git#f4d77acea0cafb126149762d7b155707ac7d99ec',
  build_deps: ['libicu'],
  deps: ['libicu'],
  conflicts: ['bun'],
  replaces: ['bun'],
  provides: ['bun'],
  phases: {
    prepare: `set -e
WK_VER="$(sed -nE 's/.*WEBKIT_VERSION = "([^"]+)".*/\\1/p' scripts/build/deps/webkit.ts)"
if [ -z "\${WK_VER}" ]; then
  echo "Error: Failed to determine WEBKIT_VERSION from scripts/build/deps/webkit.ts" >&2
  exit 1
fi
case "\${WK_VER}" in
  autobuild-*) WK_TAG="\${WK_VER}" ;;
  *) WK_TAG="autobuild-\${WK_VER}" ;;
esac
if [ ! -d vendor/WebKit ]; then
  echo "Fetching WebKit source for Bun from tag \${WK_TAG}..."
  mkdir -p vendor
  git clone --depth 1 --branch "\${WK_TAG}" --single-branch https://github.com/oven-sh/WebKit.git vendor/WebKit
fi

# Drop optnone on WTFCrashWithInfo for Android to avoid ThinLTO/minsize conflict (~3.6 MB smaller)
WTF_ASSERTIONS="vendor/WebKit/Source/WTF/wtf/Assertions.h"
if [ -f "\${WTF_ASSERTIONS}" ] && ! grep -q '!OS(ANDROID)' "\${WTF_ASSERTIONS}"; then
  sed -i 's@#if COMPILER(CLANG) && (ENABLE(DEVELOPER_MODE) || !(PLATFORM(GTK) || PLATFORM(WPE)))@#if COMPILER(CLANG) \\&\\& !OS(ANDROID) \\&\\& (ENABLE(DEVELOPER_MODE) || !(PLATFORM(GTK) || PLATFORM(WPE)))@' "\${WTF_ASSERTIONS}"
  grep -q 'COMPILER(CLANG) && !OS(ANDROID)' "\${WTF_ASSERTIONS}" || {
    echo "Error: Failed to patch WTFCrashWithInfo optnone guard in \${WTF_ASSERTIONS}" >&2
    exit 1
  }
fi
`,
    make: `set -e
export BUN_TOOLCHAIN_LLVM="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64"
export PATH="\${BUN_TOOLCHAIN_LLVM}/bin:\${PATH}"

case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) BUN_ARCH="aarch64" ;;
  x86_64|amd64|x64) BUN_ARCH="x64" ;;
  *) echo "Unsupported architecture: \${TARGET_ARCH}" >&2; exit 1 ;;
esac

export CMAKE_BUILD_PARALLEL_LEVEL="$(nproc)"
export CARGO_BUILD_JOBS="$(nproc)"
export BUN_ANDROID_ICU_ROOT="\${PREFIX}"

rustup toolchain install
bun install --frozen-lockfile || bun install
bun run build:release \\
  --abi=android \\
  --arch="\${BUN_ARCH}" \\
  --android-ndk="\${NDK:-/opt/android-ndk}" \\
  --webkit=local \\
  --canary=true \\
  --lto=on
`,
    install: `set -e
install -Dm755 build/release/bun "\${DESTDIR}\${PREFIX}/bin/bun"
ln -sf bun "\${DESTDIR}\${PREFIX}/bin/bunx"
LLVM_STRIP="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin/llvm-strip"
if [ -x "\${LLVM_STRIP}" ]; then
  "\${LLVM_STRIP}" --strip-unneeded "\${DESTDIR}\${PREFIX}/bin/bun"
elif command -v llvm-strip >/dev/null 2>&1; then
  llvm-strip --strip-unneeded "\${DESTDIR}\${PREFIX}/bin/bun"
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/bun" 2>/dev/null || true
fi

install -Dm644 completions/bun.bash \\
  "\${DESTDIR}\${PREFIX}/share/bash-completion/completions/bun"
install -Dm644 completions/bun.zsh \\
  "\${DESTDIR}\${PREFIX}/share/zsh/site-functions/_bun"
install -Dm644 completions/bun.fish \\
  "\${DESTDIR}\${PREFIX}/share/fish/vendor_completions.d/bun.fish"
`,
    test: elfTest(
      'bun',
      `  LD_LIBRARY_PATH="\${PREFIX}/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$BIN_PATH" --version
  OUT="$(LD_LIBRARY_PATH="\${PREFIX}/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$BIN_PATH" -e 'console.log(2 + 2)')"
  [ "$OUT" = "4" ]`,
    ),
  },
});
