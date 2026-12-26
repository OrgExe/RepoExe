import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'mgt',
  version: '2.31',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'tui',
  tags: ['game::board', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  description:
    'Game record display and editor for the game of Go\n Terminal Smart-Go viewer and editor built with ncurses.',
  license: 'MIT',
  homepage: 'https://tracker.debian.org/pkg/mgt',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/m/mgt/mgt_{version}.orig.tar.gz',
  sha256: '3f45caa45b42dad61eed6a9b84d570fb8571af5a02c14f42b1eaae781997674c',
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
\${CC} \${CFLAGS} -O2 -DMGT_UNIX -fcommon -Wno-implicit-function-declaration -Wno-implicit-int -I\${PREFIX}/include -I\${PREFIX}/include/ncursesw -o mgt ascii.c build.c comment.c doit.c edit.c help.c mgt.c parse.c play.c tree.c \${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lncursesw
`,
    install: `set -e
install -Dm755 mgt "\${DESTDIR}\${PREFIX}/bin/mgt"
if [ -f mgt.6 ]; then
  install -Dm644 mgt.6 "\${DESTDIR}\${PREFIX}/share/man/man6/mgt.6"
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/mgt" 2>/dev/null || true
fi
`,
    test: elfTest('mgt'),
  },
});
