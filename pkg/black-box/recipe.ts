import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'black-box',
  version: '1.4.8',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Deduction puzzle game with lasers and hidden crystals\n Black-Box is a puzzle game where you shoot rays into a grid to deduce the locations of hidden crystals by observing how the rays are absorbed, reflected, or deflected.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.linux-games.com/black-box/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/b/black-box/black-box_{version}.orig.tar.gz',
  sha256: '9cf6a31a96e487c86973a4fe4603ed16709b6196de872d34f8df785c809b73bd',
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
"\${CC_BIN}" -std=gnu89 -Wno-implicit-function-declaration -Wno-implicit-int -Wall -O2 -DVERSION=\\"1.4.8\\" \\
  -DDATADIR=\\"\${PREFIX}/share/black-box\\" \\
  -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/SFont.c src/blackbox.c -o black-box \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 black-box "\${DESTDIR}\${PREFIX}/bin/black-box"
install -d "\${DESTDIR}\${PREFIX}/share/black-box"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/black-box/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/black-box"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/black-box" 2>/dev/null || true
fi
`,
    test: elfTest('black-box'),
  },
});
