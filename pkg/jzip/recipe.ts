import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'jzip',
  version: '210r20001005d',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'tui',
  tags: ['game::adventure', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  description:
    'Text-mode interpreter for Z-Code adventure games\n Jzip runs Infocom and other Z-Code interactive fiction games (versions 1-5 and 8) in the terminal.',
  license: 'MIT',
  homepage: 'https://tracker.debian.org/pkg/jzip',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/j/jzip/jzip_{version}.orig.tar.bz2',
  sha256: '66cb903e6464cbc4d5eb105ece316c2afa2a9d8506d9eedda9222a4c1d4091ac',
  build_deps: ['ncurses'],
  deps: ['ncurses'],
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
make -f unixio.mak -j4 jzip \\
  CC="\${CC}" \\
  CFLAGS="-O2 -DPOSIX -DHAVE_GETOPT -fcommon -Wno-implicit-function-declaration -include unistd.h -I\${PREFIX}/include -I\${PREFIX}/include/ncursesw" \\
  LIBS="\${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lncursesw"
`,
    install: `set -e
install -Dm755 jzip "\${DESTDIR}\${PREFIX}/bin/jzip"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/jzip" 2>/dev/null || true
fi
`,
    test: elfTest('jzip'),
  },
});
