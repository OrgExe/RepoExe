import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'bumprace',
  version: '1.5.8',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Two-player space-racer obstacle arcade game\n BumpRace is a fast-paced arcade racing game where one or two players pilot spaceships through twisting obstacle courses against the clock.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.linux-games.com/bumprace/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/b/bumprace/bumprace_{version}.orig.tar.gz',
  sha256: 'f08b66b4228734ff5bb3e0c49688aa064b4b7e0ac097e99b4af06621aff25641',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer', 'zlib', 'libjpeg-turbo'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'zlib', 'libjpeg-turbo'],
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
"\${CC_BIN}" -Wall -O2 -DSOUND -DVERSION=\\"1.5.8\\" \\
  -DDATADIR=\\"\${PREFIX}/share/bumprace\\" \\
  -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/bumprace.c src/gfx.c src/particles.c src/menu.c src/options.c src/font.c \\
  -o bumprace \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lz -ljpeg -lm
`,
    install: `install -Dm755 bumprace "\${DESTDIR}\${PREFIX}/bin/bumprace"
install -d "\${DESTDIR}\${PREFIX}/share/bumprace"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/bumprace/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/bumprace"
install -Dm644 bumprace.6 "\${DESTDIR}\${PREFIX}/share/man/man6/bumprace.6"
install -Dm644 macosx/icon.png "\${DESTDIR}\${PREFIX}/share/pixmaps/bumprace.png"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/bumprace" 2>/dev/null || true
fi
`,
    test: elfTest('bumprace'),
  },
});
