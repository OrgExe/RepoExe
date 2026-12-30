import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'spout',
  version: '1.4',
  revision: 4,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Simple monochrome cave-flying arcade game\n Spout is a minimalist cave-flying game where the aim is to climb as high as possible using thruster exhaust to carve through and avoid obstacles.',
  license: 'MIT',
  homepage: 'https://njw.name/spout/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/s/spout/spout_{version}.orig.tar.bz2',
  sha256: '4d9423a6f10cd436576aec906a8e6f4614d4313babdad1c6be3a199c3cc5fc7a',
  build_deps: ['sdl'],
  deps: ['sdl'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    prepare: `cp -f config.def.h config.h
sed -i '1i #include <stdint.h>' spout.c
sed -i 's/unsigned long/uint32_t/g' spout.c
sed -i -e 's/\\btime\\b/game_time/g' -e 's/"game_time:/"time:/g' spout.c
`,
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
SDL_CFLAGS="$(pkg-config --cflags sdl 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL")"
"\${CC_BIN}" -std=gnu99 -O2 -Wall -DVERSION=\\"1.4\\" \\
  -I. \${SDL_CFLAGS} \${CFLAGS:-} \\
  spout.c -o spout \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 spout "\${DESTDIR}\${PREFIX}/bin/spout"
sed 's/VERSION/1.4/g' spout.1 > spout.1.tmp
install -Dm644 spout.1.tmp "\${DESTDIR}\${PREFIX}/share/man/man1/spout.1"
rm -f spout.1.tmp
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/spout" 2>/dev/null || true
fi
`,
    test: elfTest('spout'),
  },
});
