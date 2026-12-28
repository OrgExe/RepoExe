import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'dangen',
  version: '0.5',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Shoot-em-up game with intense bullet patterns\n Dangen is a fast-paced vertical shoot-em-up where survival and high scores depend on precision dodging and strategic bullet grazing.',
  license: 'Artistic-2.0',
  homepage: 'https://www.interq.or.jp/libra/oohara/dangen/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/d/dangen/dangen_{version}.orig.tar.gz',
  sha256: 'f27d3b1908c7126a19e3275dd78b8d983793c70a6e3ec61a191ab9e11bb2118c',
  build_deps: ['sdl', 'sdl-image'],
  deps: ['sdl', 'sdl-image'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat <<'EOF' > config.h
#define HAVE_ATEXIT 1
#define HAVE_INTTYPES_H 1
#define HAVE_LIBM 1
#define HAVE_LIMITS_H 1
#define HAVE_MALLOC 1
#define HAVE_MEMORY_H 1
#define HAVE_MEMSET 1
#define HAVE_REALLOC 1
#define HAVE_SQRT 1
#define HAVE_STDDEF_H 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRDUP 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_STRTOL 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "dangen"
#define PACKAGE_NAME "dangen"
#define PACKAGE_VERSION "0.5"
#define STDC_HEADERS 1
#define VERSION "0.5"
EOF
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image")"
"\${CC_BIN}" -std=gnu89 -O2 -Wno-implicit-function-declaration \\
  -DHAVE_CONFIG_H \\
  -DDATADIR=\\"\${PREFIX}/share\\" \\
  -DLOCALSTATEDIR=\\"\${PREFIX}/var\\" \\
  -I. -Ilibtenm -Irecord -Ispqr \${SDL_CFLAGS} \${CFLAGS:-} \\
  *.c libtenm/*.c record/*.c spqr/*.c \\
  -o dangen \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 dangen "\${DESTDIR}\${PREFIX}/bin/dangen"
install -d "\${DESTDIR}\${PREFIX}/share/games/dangen/image"
install -Dm644 spqr/image/font.png "\${DESTDIR}\${PREFIX}/share/games/dangen/image/font.png"
install -Dm644 dangen.6 "\${DESTDIR}\${PREFIX}/share/man/man6/dangen.6"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/dangen" 2>/dev/null || true
fi
`,
    test: elfTest('dangen'),
  },
});
