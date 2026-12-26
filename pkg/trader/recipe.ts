import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'trader',
  version: '7.21',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'tui',
  tags: ['game::strategy', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  description:
    'Simple game of interstellar trading\n Star Traders is a classic turn-based space trading game for the terminal.',
  license: 'GPL-3.0-or-later',
  homepage: 'https://www.zap.org.au/projects/trader/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/t/trader/trader_{version}.orig.tar.xz',
  sha256: '541d1180dde04173c071d5c59eaf72a6572f8dfc8065e184eaf7d14bccd0257d',
  build_deps: ['ncurses'],
  deps: ['ncurses'],
  phases: {
    prepare: `sed -i "s|requires <monetary.h> to exist in the C library|ignoring missing monetary.h|" configure
sed -i "/requires <monetary.h>/,+1d" configure
sed -i "s|#include <monetary.h>|/* monetary.h absent on Bionic */|" src/system.h
sed -i "s|if (! is_posix_locale)|if (0)|; s|n = strfmon(.*);|n = 0;|" src/utils.c
`,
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
./configure --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --disable-nls ac_cv_header_monetary_h=yes
`,
    make: `unset TARGET_ARCH
make -j4
`,
    install: `set -e
make install DESTDIR="\${DESTDIR}"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/trader" 2>/dev/null || true
fi
`,
    test: elfTest('trader'),
  },
});
