import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'moon-lander',
  version: '1.0',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    '2D lunar landing physics arcade game\n Moon Lander is a 2D game of gravity where you control thrusters to gently land your spacecraft on the landing pad before running out of fuel or crashing.',
  license: 'BSD-2-Clause',
  homepage: 'https://tracker.debian.org/pkg/moon-lander',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/m/moon-lander/moon-lander_{version}.orig.tar.gz',
  sha256: '76388460d9379b56e9fb33128cd675da260aacd3a3d8304f39adf8f4b501c6ab',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    prepare: `sed -i "s|#define DATAPATH \\"\\"|#define DATAPATH \\"\${PREFIX}/share/moon-lander/\\"|" moon_lander.c
`,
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
"\${CC_BIN}" -Wall -O2 \${SDL_CFLAGS} \${CFLAGS:-} \\
  moon_lander.c game_lib.c DT_drawtext.c -o moon-lander.bin \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 moon-lander.bin "\${DESTDIR}\${PREFIX}/bin/moon-lander"
install -d "\${DESTDIR}\${PREFIX}/share/moon-lander"
cp -R images fonts sounds "\${DESTDIR}\${PREFIX}/share/moon-lander/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/moon-lander"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/moon-lander" 2>/dev/null || true
fi
`,
    test: elfTest('moon-lander'),
  },
});
