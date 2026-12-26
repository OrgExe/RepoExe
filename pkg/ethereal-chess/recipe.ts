import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'ethereal-chess',
  version: '14.00',
  revision: 1,
  auto_update: true,
  update_strategy: 'git_tag',
  section: 'games',
  interface: 'cli',
  tags: ['game::board:chess', 'interface::commandline', 'role::program'],
  description:
    'Strong UCI-compliant chess engine\n Ethereal is a high-performance open-source chess engine written in C.',
  license: 'GPL-3.0-or-later',
  homepage: 'https://github.com/AndyGrant/Ethereal',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://github.com/AndyGrant/Ethereal.git#v{version}',
  phases: {
    make: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
ARCH_SEL="\${TARGET_ARCH:-aarch64}"
unset TARGET_ARCH
case "\${ARCH_SEL}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
  i686) CLANG_PREFIX="i686-linux-android24" ;;
esac
CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
cd src
\${CC} -std=gnu11 -O3 -DNDEBUG -DUSE_NNUE=0 -Wall -Wno-shadow *.c pyrrhic/tbprobe.c -lm -o Ethereal
`,
    install: `set -e
install -Dm755 src/Ethereal "\${DESTDIR}\${PREFIX}/bin/ethereal-chess"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/ethereal-chess" 2>/dev/null || true
fi
`,
    test: elfTest('ethereal-chess'),
  },
});
