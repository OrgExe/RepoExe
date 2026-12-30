import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'xsoldier',
  version: '1.8',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Shoot-' +
    '\'em-up game with the "not shooting" bonus\n Xsoldier is a vertical arcade space shooter featuring a risk-reward bonus mechanic for weaving through enemies without firing.',
  license: 'GPL-2.0-only',
  homepage: 'http://www.interq.or.jp/libra/oohara/xsoldier/index.html',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/x/xsoldier/xsoldier_{version}.orig.tar.gz',
  sha256: '4d1a60513a2738e5dc09a25b4ab7bdbcd88705a5cc7ef0ad6f27263b914cdae6',
  build_deps: ['libx11', 'libxpm', 'sdl', 'sdl-image'],
  deps: ['sdl', 'sdl-image'],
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
#define PACKAGE "xsoldier"
#define VERSION "1.8"
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_IMAGE 1
#define HAVE_SDL 1
#define STDC_HEADERS 1
#define HAVE_UNISTD_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRING_H 1
#define HAVE_RAND 1
#define DATADIR "\${PREFIX}/share"
#define LOCALSTATEDIR "\${PREFIX}/var"
#define SCOREFILE "xsoldier.scores"
EOF
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image x11 xpm 2>/dev/null || echo "-I\${PREFIX}/include/SDL -I\${PREFIX}/include -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image")"
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -DHAVE_CONFIG_H -DHAVE_SDL \\
  -I. \${SDL_CFLAGS} \${CFLAGS:-} \\
  boss.c callback.c common.c ending.c enemy.c enemyshot.c game.c \\
  graphic.c image.c input.c joystick.c main.c manage.c opening.c \\
  player.c score.c sin.c star.c \\
  -o xsoldier \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 xsoldier "\${DESTDIR}\${PREFIX}/bin/xsoldier"
install -d "\${DESTDIR}\${PREFIX}/share/games/xsoldier" "\${DESTDIR}\${PREFIX}/var/games/xsoldier"
cp -R pixmap/* "\${DESTDIR}\${PREFIX}/share/games/xsoldier/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/xsoldier.desktop"
[Desktop Entry]
Type=Application
Name=Xsoldier
Comment=Vertical arcade space shooter
Exec=xsoldier
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/xsoldier" 2>/dev/null || true
fi
`,
    test: elfTest('xsoldier'),
  },
});
