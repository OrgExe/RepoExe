import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'ltris',
  version: '2.0.4',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Classic Tetris clone with themes and multiplayer\n LTris2 is a polished Tetris clone featuring multiple game modes, custom themes, highscores, sound effects, and local multiplayer.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://lgames.sourceforge.io/LTris/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/l/ltris/ltris_{version}.orig.tar.gz',
  sha256: '482150495f9d87bb139d5af1abec7030383c37fdb3e75a45e9bad67ead798eda',
  build_deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-ttf'],
  deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-ttf'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang"; CXX_BIN="\${NDK_BIN}/aarch64-linux-android24-clang++" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang"; CXX_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang"; CXX_BIN="\${NDK_BIN}/x86_64-linux-android24-clang++" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang"; CXX_BIN="\${NDK_BIN}/i686-linux-android24-clang++" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat <<'EOF' > config.h
#define HAVE_INTTYPES_H 1
#define HAVE_LIBM 1
#define HAVE_LIBSDL2 1
#define HAVE_LIBSDL2_IMAGE 1
#define HAVE_LIBSDL2_MIXER 1
#define HAVE_LIBSDL2_TTF 1
#define HAVE_MALLOC 1
#define HAVE_MEMSET 1
#define HAVE_REALLOC 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRCHR 1
#define HAVE_STRDUP 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_STRRCHR 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "ltris2"
#define PACKAGE_NAME "ltris2"
#define PACKAGE_STRING "ltris2 2.0.4"
#define PACKAGE_VERSION "2.0.4"
#define STDC_HEADERS 1
#define VERSION "2.0.4"
EOF
PKG_CFLAGS="$(pkg-config --cflags sdl2 SDL2_image SDL2_mixer SDL2_ttf)"
PKG_LIBS="$(pkg-config --libs sdl2 SDL2_image SDL2_mixer SDL2_ttf)"
COMMON_DEFS="-DHAVE_CONFIG_H -DSRC_DIR=\\"\${PREFIX}/share/ltris2\\" -DDATADIR=\\"\${PREFIX}/share/ltris2\\" -DCONFIG_DIR_NAME=\\".ltris2\\" -DCONFIGDIR=\\".ltris2\\" -DHI_DIR=\\"\${PREFIX}/var/games\\" -DHISCOREDIR=\\"\${PREFIX}/var/games\\" -DLOCALEDIR=\\"\${PREFIX}/share/locale\\""
LIBGAME_OBJS=""
for f in libgame/*.c; do
  obj="\${f%.c}.o"
  "\${CC_BIN}" -O2 -Wno-implicit-function-declaration -Wno-int-conversion -Wno-format \\
    \${COMMON_DEFS} -I. -Ilibgame \${PKG_CFLAGS} \${CFLAGS:-} -c "\${f}" -o "\${obj}"
  LIBGAME_OBJS="\${LIBGAME_OBJS} \${obj}"
done
"\${CXX_BIN}" -O2 \\
  \${COMMON_DEFS} -I. -Ilibgame -Isrc \${PKG_CFLAGS} \${CXXFLAGS:-} \\
  src/*.cpp \${LIBGAME_OBJS} \\
  -o ltris2 \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${PKG_LIBS} -lm
`,
    install: `install -Dm755 ltris2 "\${DESTDIR}\${PREFIX}/bin/ltris2"
install -d "\${DESTDIR}\${PREFIX}/share/ltris2/themes" "\${DESTDIR}\${PREFIX}/var/games"
install -m644 src/figures "\${DESTDIR}\${PREFIX}/share/ltris2/figures"
cp -R src/themes/Standard "\${DESTDIR}\${PREFIX}/share/ltris2/themes/"
find "\${DESTDIR}\${PREFIX}/share/ltris2" -name 'Makefile*' -delete
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/ltris2"
install -Dm644 src/empty.hscr "\${DESTDIR}\${PREFIX}/var/games/ltris2.hscr"
install -Dm644 ltris2.desktop "\${DESTDIR}\${PREFIX}/share/applications/ltris2.desktop"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/ltris2" 2>/dev/null || true
fi
`,
    test: elfTest('ltris2'),
  },
});
