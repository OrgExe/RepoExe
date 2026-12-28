import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'barrage',
  version: '1.0.8',
  revision: 3,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Destructive shooting range arcade game\n Barrage is a violent action game where you control a gun turret and try to destroy as many soldiers, jeeps, and tanks as possible before your time runs out.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://lgames.sourceforge.io/Barrage/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/b/barrage/barrage_{version}.orig.tar.gz',
  sha256: '0a0ee556c0b033ce63e4e857bf1c60b1256fe84b84ea45d5a1b057e82ebcb84f',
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
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_mixer")"
"\${CC_BIN}" -Wall -O2 -DAUDIO_ENABLED -DVERSION=\\"1.0.8\\" \\
  -DSRC_DIR=\\"\${PREFIX}/share/barrage\\" \\
  -DCONFIGDIRNAME=\\".\\" \\
  -DHISCOREDIR=\\"\${PREFIX}/var/games\\" \\
  -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/main.c src/particle.c src/shots.c src/units.c \\
  src/data.c src/chart.c src/bfield.c src/menu.c src/SFont.c \\
  -o barrage \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 barrage "\${DESTDIR}\${PREFIX}/bin/barrage"
install -d "\${DESTDIR}\${PREFIX}/share/barrage/gfx" "\${DESTDIR}\${PREFIX}/share/barrage/sounds" "\${DESTDIR}\${PREFIX}/var/games"
cp -R src/gfx/*.bmp "\${DESTDIR}\${PREFIX}/share/barrage/gfx/"
cp -R src/sounds/*.wav "\${DESTDIR}\${PREFIX}/share/barrage/sounds/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/barrage"
install -Dm644 src/empty.hscr "\${DESTDIR}\${PREFIX}/var/games/barrage.hscr"
install -Dm644 barrage.desktop "\${DESTDIR}\${PREFIX}/share/applications/barrage.desktop"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/barrage" 2>/dev/null || true
fi
`,
    test: elfTest('barrage'),
  },
});
