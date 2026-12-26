import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'tetrinet-client',
  version: '0.11+git20080905.a98fcc1',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'tui',
  tags: ['game::tetris', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  description:
    'Textmode client for TetriNET multiplayer Tetris\n Classic console client for playing TetriNET over the network using ncurses.',
  license: 'public-domain',
  homepage: 'https://tracker.debian.org/pkg/tetrinet',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/t/tetrinet/tetrinet_{version}.orig.tar.xz',
  sha256: 'd6dda6e4ccf0a293aea952d25d2487145879215fc9f1fdaeaa4cb72029de957a',
  build_deps: ['ncurses'],
  deps: ['ncurses'],
  phases: {
    prepare: `sed -i "s|-lncurses|\${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lncursesw|g" Makefile
`,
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
make -j4 tetrinet \\
  CC="\${CC}" \\
  CFLAGS="\${CFLAGS} -O2 -Wall -fno-builtin-log -fcommon -DHAVE_IPV6 -I\${PREFIX}/include -I\${PREFIX}/include/ncursesw" \\
  LDFLAGS="\${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lncursesw"
`,
    install: `set -e
install -Dm755 tetrinet "\${DESTDIR}\${PREFIX}/bin/tetrinet"
if [ -f tetrinet.6 ]; then
  install -Dm644 tetrinet.6 "\${DESTDIR}\${PREFIX}/share/man/man6/tetrinet.6"
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/tetrinet" 2>/dev/null || true
fi
`,
    test: elfTest('tetrinet'),
  },
});
