import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'bugsquish',
  version: '0.0.6',
  revision: 3,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Bug-swatting arcade action game\n Bug Squish is an action game where you must swat bugs descending toward your arm using a flyswatter before they draw too much blood.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.newbreedsoftware.com/bugsquish/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/b/bugsquish/bugsquish_{version}.orig.tar.gz',
  sha256: '1ad1e216a8e354ddb5d46469bdadb57271461b039f16642df368fa04bcc80f2b',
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
  -DDATA_PREFIX=\\"\${PREFIX}/share/bugsquish/\\" \\
  \${SDL_CFLAGS} \${CFLAGS:-} \\
  bugsquish.c -o bugsquish \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 bugsquish "\${DESTDIR}\${PREFIX}/bin/bugsquish"
install -d "\${DESTDIR}\${PREFIX}/share/bugsquish"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/bugsquish/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/bugsquish"
install -Dm644 data/images/icon.png "\${DESTDIR}\${PREFIX}/share/pixmaps/bugsquish.png"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/bugsquish" 2>/dev/null || true
fi
`,
    test: elfTest('bugsquish'),
  },
});
