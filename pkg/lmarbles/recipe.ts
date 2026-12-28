import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'lmarbles',
  version: '1.1.2',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Atomix-like marble puzzle game\n LMarbles is a puzzle game inspired by Atomix where you push marbles to assemble specific figures inside a time and move limit.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://lgames.sourceforge.io/LMarbles/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/l/lmarbles/lmarbles_{version}.orig.tar.gz',
  sha256: '294902c1be2facd2805b8531eae00f2cba89216ed995e8432741ee3986103f36',
  build_deps: ['sdl', 'sdl-mixer'],
  deps: ['sdl', 'sdl-mixer'],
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
#define HAVE_INTTYPES_H 1
#define HAVE_LIBM 1
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_MIXER 1
#define HAVE_STDINT_H 1
#define HAVE_STDIO_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "lmarbles"
#define PACKAGE_NAME "lmarbles"
#define PACKAGE_STRING "lmarbles 1.1.2"
#define PACKAGE_VERSION "1.1.2"
#define SOUND 1
#define STDC_HEADERS 1
#define VERSION "1.1.2"
EOF
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_mixer")"
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \\
  -DHAVE_CONFIG_H \\
  -DSRC_DIR=\\"\${PREFIX}/share/lmarbles\\" \\
  -DCONFIGDIR=\\".lmarbles\\" \\
  -DPRF_DIR=\\"\${PREFIX}/var/games\\" \\
  -DLOCALEDIR=\\"\${PREFIX}/share/locale\\" \\
  -I. -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/*.c \\
  -o lmarbles \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 lmarbles "\${DESTDIR}\${PREFIX}/bin/lmarbles"
install -d "\${DESTDIR}\${PREFIX}/share/lmarbles" "\${DESTDIR}\${PREFIX}/var/games"
for d in gfx levels manual sounds; do
  if [ -d "src/\${d}" ]; then
    cp -R "src/\${d}" "\${DESTDIR}\${PREFIX}/share/lmarbles/"
  fi
done
find "\${DESTDIR}\${PREFIX}/share/lmarbles" -name 'Makefile*' -delete
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/lmarbles"
install -Dm644 lmarbles.6 "\${DESTDIR}\${PREFIX}/share/man/man6/lmarbles.6"
install -Dm644 lmarbles.desktop "\${DESTDIR}\${PREFIX}/share/applications/lmarbles.desktop"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/lmarbles" 2>/dev/null || true
fi
`,
    test: elfTest('lmarbles'),
  },
});
