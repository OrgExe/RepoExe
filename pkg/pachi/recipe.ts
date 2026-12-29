import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'pachi',
  version: '1.0',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'game::platform', 'uitoolkit::sdl', 'role::program'],
  description:
    'Platform game inspired by Manic Miner and Jet Set Willy\n Pachi el Marciano is a retro platform arcade game with colorful graphics, sound effects, and challenging stages.',
  license: 'GPL-2.0-or-later',
  homepage: 'http://dragontech.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/p/pachi/pachi_{version}.orig.tar.gz',
  sha256: '134a51773d5e441dc31aed4e57b3543afdefe2d8efedeaa05acb85cac0fa9c52',
  build_deps: ['sdl', 'sdl-mixer'],
  deps: ['sdl', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CXX_BIN="\${NDK_BIN}/aarch64-linux-android24-clang++" ;;
  arm) CXX_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
  x86_64) CXX_BIN="\${NDK_BIN}/x86_64-linux-android24-clang++" ;;
  i686) CXX_BIN="\${NDK_BIN}/i686-linux-android24-clang++" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_mixer")"
cat <<'EOF' > config.h
#define PACKAGE "pachi"
#define VERSION "1.0"
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_MIXER 1
#define STDC_HEADERS 1
EOF
"\${CXX_BIN}" -O2 -DDATADIR=\\"\${PREFIX}/share/pachi\\" -DSCOREDIR=\\"\${PREFIX}/var/games/pachi\\" \\
  -I. -Isrc \${SDL_CFLAGS} \${CXXFLAGS:-} \\
  src/faes.cpp \\
  -o pachi \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 pachi "\${DESTDIR}\${PREFIX}/bin/pachi"
install -d "\${DESTDIR}\${PREFIX}/share/pachi" "\${DESTDIR}\${PREFIX}/var/games/pachi/data"
cp -R Tgfx data fonts music sounds "\${DESTDIR}\${PREFIX}/share/pachi/"
install -Dm644 data/scores.dat "\${DESTDIR}\${PREFIX}/var/games/pachi/data/scores.dat"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/pachi.desktop"
[Desktop Entry]
Type=Application
Name=Pachi el Marciano
Comment=Retro platform game
Exec=pachi
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/pachi" 2>/dev/null || true
fi
`,
    test: elfTest('pachi'),
  },
});
