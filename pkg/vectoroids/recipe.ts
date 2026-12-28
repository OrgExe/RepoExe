import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'vectoroids',
  version: '1.1.2',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Vector-based rock-shooting arcade game\n Vectoroids is an Asteroids-like arcade game using SDL2 with smooth scaling, rotating vector graphics, and sound effects.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.newbreedsoftware.com/vectoroids/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/v/vectoroids/vectoroids_{version}.orig.tar.xz',
  sha256: '1698bab62ed8c532cebf23fb6b46461a1bcb7945e43ee425c93fb6c5a788896e',
  build_deps: ['sdl2', 'sdl2-image', 'sdl2-mixer'],
  deps: ['sdl2', 'sdl2-image', 'sdl2-mixer'],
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
SDL_CFLAGS="$(pkg-config --cflags sdl2 SDL2_image SDL2_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL2 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl2 SDL2_image SDL2_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL2 -lSDL2_image -lSDL2_mixer")"
"\${CC_BIN}" -Wall -std=c99 -O2 -D__SOUND -DJOY_YES -DLINUX \\
  -DDATA_PREFIX=\\"\${PREFIX}/share/vectoroids/\\" \\
  \${SDL_CFLAGS} \${CFLAGS:-} \\
  vectoroids.c -o vectoroids \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 vectoroids "\${DESTDIR}\${PREFIX}/bin/vectoroids"
install -d "\${DESTDIR}\${PREFIX}/share/vectoroids"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/vectoroids/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/vectoroids"
install -Dm644 vectoroids.6 "\${DESTDIR}\${PREFIX}/share/man/man6/vectoroids.6"
install -Dm644 data/images/icon.png "\${DESTDIR}\${PREFIX}/share/pixmaps/vectoroids.png"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/vectoroids" 2>/dev/null || true
fi
`,
    test: elfTest('vectoroids'),
  },
});
