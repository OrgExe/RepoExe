import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'madbomber',
  version: '0.2.5',
  revision: 3,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    "Kaboom!-inspired bomb-catching arcade game\n Mad Bomber is a clone of Activision's classic Atari 2600 game Kaboom!, where you catch falling bombs in buckets of water before they hit the ground.",
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.newbreedsoftware.com/madbomber/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/m/madbomber/madbomber_{version}.orig.tar.gz',
  sha256: '951ec8cfde3965255ceafa92fdbbbb50a1981b71afcf359c58c7d22dbf122f48',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer'],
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
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
"\${CC_BIN}" -Wall -O2 -D__SOUND -DLINUX \\
  -DDATA_PREFIX=\\"\${PREFIX}/share/madbomber/\\" \\
  \${SDL_CFLAGS} \${CFLAGS:-} \\
  madbomber.c -o madbomber \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 madbomber "\${DESTDIR}\${PREFIX}/bin/madbomber"
install -d "\${DESTDIR}\${PREFIX}/share/madbomber"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/madbomber/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/madbomber"
install -Dm644 data/images/icon.png "\${DESTDIR}\${PREFIX}/share/pixmaps/madbomber.png"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/madbomber" 2>/dev/null || true
fi
`,
    test: elfTest('madbomber'),
  },
});
