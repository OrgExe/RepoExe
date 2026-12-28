import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'rockdodger',
  version: '1.1.4',
  revision: 3,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Dodge-the-rocks space arcade game\n Rock Dodger is a fast-paced arcade game where you pilot a spaceship through an increasingly dense field of asteroids while managing shields and lasers.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://bitbucket.org/rpkrawczyk/rockdodger/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/r/rockdodger/rockdodger_{version}.orig.tar.gz',
  sha256: '75c12b6d38c4c3254e7902636311a972870a1417928df25d855e1da2a98d8969',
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
make -j4 \\
  TARGET_ARCH="" \\
  CC="\${CC_BIN}" \\
  prefix="\${PREFIX}" \\
  datadir="\${PREFIX}/share" \\
  gamesdir="\${PREFIX}/var/games" \\
  COMPILEDATE="2025-01-01" \\
  OPTIONS="-DVERSION=\\\\\\"1.1.4\\\\\\" -DCOMPILEDATE=\\\\\\"2025-01-01\\\\\\" -O2 -DNDEBUG -Wall \${SDL_CFLAGS} -I\${PREFIX}/include" \\
  LIBRARIES="\${SDL_LIBS} -lm" \\
  LDFLAGS="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-}"
`,
    install: `install -Dm755 rockdodger "\${DESTDIR}\${PREFIX}/bin/rockdodger"
install -d "\${DESTDIR}\${PREFIX}/share/rockdodger/images"
cp -R data/*.png data/*.wav data/*.aiff data/*.mod data/*.gif data/iff.* "\${DESTDIR}\${PREFIX}/share/rockdodger/"
cp -R data/images/* "\${DESTDIR}\${PREFIX}/share/rockdodger/images/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/rockdodger"
install -d "\${DESTDIR}\${PREFIX}/var/games"
install -Dm644 rockdodger.6 "\${DESTDIR}\${PREFIX}/share/man/man6/rockdodger.6"
install -Dm644 rockdodger.desktop "\${DESTDIR}\${PREFIX}/share/applications/rockdodger.desktop"
install -Dm644 rockdodger.icon.64x64.xpm "\${DESTDIR}\${PREFIX}/share/pixmaps/rockdodger.xpm"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/rockdodger" 2>/dev/null || true
fi
`,
    test: elfTest('rockdodger'),
  },
});
