import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'lbreakout2',
  version: '2.6.5',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Ball-and-paddle arcade game with levels and themes\n LBreakout2 is a polished Breakout clone featuring over 50 levels, power-ups, custom themes, highscores, and sound effects.',
  license: 'GPL-2.0-or-later',
  homepage: 'http://lgames.sourceforge.net/index.php?project=LBreakout2',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/l/lbreakout2/lbreakout2_{version}.orig.tar.gz',
  sha256: '9104d6175553da3442dc6a5fc407a669e2f5aff3eedc5d30409eb003b7a78d6f',
  build_deps: ['libpng', 'sdl', 'sdl-mixer', 'zlib'],
  deps: ['libpng', 'sdl', 'sdl-mixer', 'zlib'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat <<EOF > config.h
#define PACKAGE "lbreakout2"
#define VERSION "2.6.5"
#define AUDIO_ENABLED 1
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_MIXER 1
#define HAVE_LIBPNG 1
#define HAVE_LIBZ 1
#define HAVE_LIBM 1
#define STDC_HEADERS 1
#define HAVE_UNISTD_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRING_H 1
#define SRC_DIR "\${PREFIX}/share/lbreakout2"
#define HI_DIR "\${PREFIX}/var/games/lbreakout2"
#define LOCALEDIR "\${PREFIX}/share/locale"
#define DOC_DIR "\${PREFIX}/share/doc/lbreakout2"
EOF
PKG_CFLAGS="$(pkg-config --cflags sdl SDL_mixer libpng zlib 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
PKG_LIBS="$(pkg-config --libs sdl SDL_mixer libpng zlib 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_mixer -lpng -lz")"
cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
int setresuid(uid_t r, uid_t e, uid_t s) { (void)r; (void)e; (void)s; return 0; }
int setresgid(gid_t r, gid_t e, gid_t s) { (void)r; (void)e; (void)s; return 0; }
EOF
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -Wno-int-conversion -DHAVE_CONFIG_H \\
  -DAUDIO_ENABLED=1 -DSRC_DIR=\\"\${PREFIX}/share/lbreakout2\\" -DHI_DIR=\\"\${PREFIX}/var/games/lbreakout2\\" \\
  -I. -Icommon -Igui -Igame -Iclient \${PKG_CFLAGS} \${CFLAGS:-} \\
  android_privdrop_stub.c common/*.c $(find gui -name '*.c' ! -name 'list.c' | sort) game/*.c client/*.c \\
  -o lbreakout2 \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${PKG_LIBS} -lm
`,
    install: `install -Dm755 lbreakout2 "\${DESTDIR}\${PREFIX}/bin/lbreakout2"
install -d "\${DESTDIR}\${PREFIX}/share/lbreakout2" "\${DESTDIR}\${PREFIX}/var/games/lbreakout2"
for d in gfx gui_theme levels sounds themes; do
  if [ -d "client/$d" ]; then cp -R "client/$d" "\${DESTDIR}\${PREFIX}/share/lbreakout2/"; fi
done
if [ -f client/empty.hscr ]; then install -m644 client/empty.hscr "\${DESTDIR}\${PREFIX}/var/games/lbreakout2/lbreakout2.hscr"; fi
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/lbreakout2.desktop"
[Desktop Entry]
Type=Application
Name=LBreakout2
Comment=Ball-and-paddle arcade game
Exec=lbreakout2
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/lbreakout2" 2>/dev/null || true
fi
`,
    test: elfTest('lbreakout2'),
  },
});
