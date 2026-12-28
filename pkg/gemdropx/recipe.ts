import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'gemdropx',
  version: '0.9',
  revision: 3,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Fast-paced falling-gem puzzle game\n Gem Drop X is a fast-paced puzzle game where you grab and throw colored gems from the bottom of the screen to match three or more in a column.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.newbreedsoftware.com/gemdropx/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/g/gemdropx/gemdropx_{version}.orig.tar.gz',
  sha256: 'e50495d292a1d456c28044efbf07c16d8865f8d95e1caba86f4c5b2e3fb1d28f',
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
"\${CC_BIN}" -Wall -O2 -DSOUND -DJOYSTICK -DNOT_EMBEDDED \\
  -DDATA_PREFIX=\\"\${PREFIX}/share/gemdropx\\" \\
  \${SDL_CFLAGS} \${CFLAGS:-} \\
  gemdropx.c -o gemdropx \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 gemdropx "\${DESTDIR}\${PREFIX}/bin/gemdropx"
install -d "\${DESTDIR}\${PREFIX}/share/gemdropx"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/gemdropx/"
chmod -R a+rX "\${DESTDIR}\${PREFIX}/share/gemdropx"
install -Dm644 data/images/gemdropx-icon.xpm "\${DESTDIR}\${PREFIX}/share/pixmaps/gemdropx.xpm"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/gemdropx" 2>/dev/null || true
fi
`,
    test: elfTest('gemdropx'),
  },
});
