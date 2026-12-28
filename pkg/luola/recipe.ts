import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'luola',
  version: '1.3.2',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Multiplayer cavern-flying arcade game\n Luola is a 2D multiplayer arcade game where players pilot small V-shaped ships through destructible caverns, inspired by Wings and Tunneler.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.luolamies.org/software/luola/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/l/luola/luola_{version}.orig.tar.gz',
  sha256: '3d0af35f379f9e058a0178f341100c1f9d28ced21d6c623a458661ca44cda337',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-ttf', 'zlib'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-ttf', 'zlib'],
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
#define HAVE_DIRENT_H 1
#define HAVE_FCNTL_H 1
#define HAVE_INTTYPES_H 1
#define HAVE_LIBSDL_IMAGE 1
#define HAVE_LIBSDL_MIXER 1
#define HAVE_LIBSDL_TTF 1
#define HAVE_LIBZ 1
#define HAVE_MALLOC 1
#define HAVE_MEMORY_H 1
#define HAVE_MEMSET 1
#define HAVE_MKDIR 1
#define HAVE_REALLOC 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRCASECMP 1
#define HAVE_STRCHR 1
#define HAVE_STRDUP 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_STRRCHR 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_UNISTD_H 1
#define HAVE_VPRINTF 1
#define PACKAGE "luola"
#define PACKAGE_NAME "Luola"
#define PACKAGE_STRING "Luola 1.3.2"
#define PACKAGE_VERSION "1.3.2"
#define STDC_HEADERS 1
#define VERSION "1.3.2"
EOF
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer SDL_ttf 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer SDL_ttf 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer -lSDL_ttf")"
"\${CC_BIN}" -std=gnu89 -O2 -fcommon -Wno-implicit-function-declaration \\
  -DHAVE_CONFIG_H \\
  -DPACKAGE_DATA_DIR=\\"\${PREFIX}/share/luola\\" \\
  -I. -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/*.c \\
  -o luola \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lz -lm
`,
    install: `install -Dm755 luola "\${DESTDIR}\${PREFIX}/bin/luola"
install -d "\${DESTDIR}\${PREFIX}/share/luola/font" "\${DESTDIR}\${PREFIX}/share/luola/levels"
install -m644 data/gfx.ldat data/sfx.ldat "\${DESTDIR}\${PREFIX}/share/luola/"
install -m644 data/font/font1.png data/font/font2.png data/font/fonts.cfg data/font/freesans.ttf "\${DESTDIR}\${PREFIX}/share/luola/font/"
install -m644 data/levels/LEVELS "\${DESTDIR}\${PREFIX}/share/luola/levels/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/luola"
install -Dm644 luola.desktop "\${DESTDIR}\${PREFIX}/share/applications/luola.desktop"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/luola" 2>/dev/null || true
fi
`,
    test: elfTest('luola'),
  },
});
