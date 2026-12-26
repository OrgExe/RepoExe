import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'chroma-curses',
  version: '1.19',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'tui',
  tags: ['game::puzzle', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  description:
    'Abstract puzzle game for the terminal\n Chroma is an abstract puzzle game using ncurses where you manipulate colored shapes to solve levels.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://level0.uk/chroma/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/c/chroma/chroma_{version}-2.tar.gz',
  sha256: 'f1fae7e7c4ca599e9a84ee768ae3df32ea8f58f19b60c5a1211d1434afb6687b',
  build_deps: ['ncurses'],
  deps: ['ncurses'],
  phases: {
    configure: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
esac
export CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
export CFLAGS="\${CFLAGS} -O2 -I\${PREFIX}/include -I\${PREFIX}/include/ncursesw"
export LDFLAGS="\${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"
export LIBS="-lncursesw"
./configure --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --datadir="\${PREFIX}/share/games" --disable-sdl --enable-curses
`,
    make: `unset TARGET_ARCH
make -j4
`,
    install: `set -e
make install DESTDIR="\${DESTDIR}"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/chroma-curses" 2>/dev/null || true
fi
`,
    test: elfTest('chroma-curses'),
  },
});
