import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'circuslinux',
  version: '1.0.3',
  revision: 3,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Balloon-popping clown arcade game\n Circus Linux! is based on the Atari 2600 game Circus Atari, where you slide a seesaw to bounce clowns into the air to pop rows of balloons.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.newbreedsoftware.com/circus-linux/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/c/circuslinux/circuslinux_{version}.orig.tar.gz',
  sha256: 'bf9550ebd598a9e7d93a20d80ff466475122f8b023314bb1e07c31e8c608ce8a',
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
"\${CC_BIN}" -Wall -O2 -DLINUX -DVERSION=\\"1.0.3\\" \\
  -DDATA_PREFIX=\\"\${PREFIX}/share/circuslinux/\\" \\
  \${SDL_CFLAGS} \${CFLAGS:-} \\
  circuslinux.c -o circuslinux \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 circuslinux "\${DESTDIR}\${PREFIX}/bin/circuslinux"
install -d "\${DESTDIR}\${PREFIX}/share/circuslinux"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/circuslinux/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/circuslinux"
install -Dm644 data/images/icon.png "\${DESTDIR}\${PREFIX}/share/pixmaps/circuslinux.png"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/circuslinux" 2>/dev/null || true
fi
`,
    test: elfTest('circuslinux'),
  },
});
