import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'sjaakii',
  version: '1.4.1',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'cli',
  tags: ['game::board:chess', 'interface::commandline', 'role::program'],
  description:
    'Chess variant engine supporting UCI and XBoard\n Sjaak II plays orthodox chess as well as many regional and fairy chess variants.',
  license: 'GPL-3.0-or-later',
  homepage: 'https://www.eglebbk.dds.nl/program/chess-index.html',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/s/sjaakii/sjaakii_{version}.orig.tar.gz',
  sha256: 'acd4e76b3f31d19fe83d39a8eb652b11c47b189ff5f9dc4daaeea631dde492d1',
  phases: {
    configure: `export SCCACHE_DISABLE=1
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
  arm) ANDROID_ABI="armeabi-v7a" ;;
  x86_64) ANDROID_ABI="x86_64" ;;
  i686) ANDROID_ABI="x86" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cmake -S . -B build -G Ninja \\
  -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \\
  -DCMAKE_TOOLCHAIN_FILE="\${NDK:-/opt/android-ndk}/build/cmake/android.toolchain.cmake" \\
  -DANDROID_ABI="\${ANDROID_ABI}" \\
  -DANDROID_PLATFORM=android-24 \\
  -DCMAKE_BUILD_TYPE=Release \\
  -DCMAKE_INSTALL_PREFIX="\${PREFIX}" \\
  -DWANT_NATIVE=OFF \\
  -DWANT_SSE42=OFF \\
  -DWANT_SSE3=OFF \\
  -DWANT_SSE2=OFF \\
  -DWANT_WERROR=OFF
`,
    make: `ninja -C build -j4
`,
    install: `set -e
DESTDIR="\${DESTDIR}" ninja -C build install
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/sjaakii" 2>/dev/null || true
fi
`,
    test: elfTest('sjaakii'),
  },
});
