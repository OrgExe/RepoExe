import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'biniax2',
  version: '1.30',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Logic game with arcade and tactics modes\n Biniax-2 is a fast-paced and original puzzle game with realtime, turn-based, and multiplayer modes.',
  license: 'Zlib',
  homepage: 'https://biniax.com/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/b/biniax2/biniax2_{version}.orig.tar.gz',
  sha256: '2c09f6f0a5fe453a409d990d72a964636ee91ca91daac99f0db861b8f42531bf',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    make: `set -e
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
sed -i "s|\\"data/|\\"\${PREFIX}/share/biniax2/|g" biniax.c desktop/*.c
sed -i "s|^BNX_INP _Inp;|extern BNX_INP _Inp;|" desktop/inp.h
printf "\\nBNX_INP _Inp;\\n" >> desktop/inp.c
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
"\${CC_BIN}" -O2 -fcommon -I. -Idesktop \${SDL_CFLAGS} \${CFLAGS:-} \\
  biniax.c hof.c desktop/cfg.c desktop/gfx.c desktop/snd.c desktop/inp.c desktop/sys.c \\
  -o biniax2 \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 biniax2 "\${DESTDIR}\${PREFIX}/bin/biniax2"
install -d "\${DESTDIR}\${PREFIX}/share/biniax2"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/biniax2/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/biniax2"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/biniax2" 2>/dev/null || true
fi
`,
    test: elfTest('biniax2'),
  },
});
