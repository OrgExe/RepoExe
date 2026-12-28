import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'biloba',
  version: '0.9.3',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::board', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Turn-based abstract strategy board game\n Biloba is a turn-based strategy board game for 1 to 4 players featuring octagonal board play, local/AI opponents, and network multiplayer.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://biloba.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/b/biloba/biloba_{version}.orig.tar.gz',
  sha256: 'a088d91bf1df8e2df643da95b5b55494dca82e5e64f28b2ffa9308bd47e12c61',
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
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \\
  -DVERSION=\\"0.9.3\\" \\
  -DMYDATADIR=\\"\${PREFIX}/share/biloba\\" \\
  -I. -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/board.c src/main.c src/utils.c src/tile.c src/pawn.c src/logic.c \\
  src/player.c src/arrow.c src/local_input.c src/options.c src/font.c \\
  src/net.c src/netops.c src/llist.c src/game.c src/computer.c src/help.c \\
  src/msg.c src/sound.c src/server.c src/widget.c src/replay.c \\
  -o biloba \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \\
  -DVERSION=\\"0.9.3\\" \\
  -DMYDATADIR=\\"\${PREFIX}/share/biloba\\" \\
  -I. -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/netops.c src/server-main.c src/server.c src/llist.c src/replay.c src/game.c \\
  -o biloba-server \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 biloba "\${DESTDIR}\${PREFIX}/bin/biloba"
install -Dm755 biloba-server "\${DESTDIR}\${PREFIX}/bin/biloba-server"
install -d "\${DESTDIR}\${PREFIX}/share/biloba"
for d in common en es fr snd; do
  if [ -d "res/\${d}" ]; then
    cp -R "res/\${d}" "\${DESTDIR}\${PREFIX}/share/biloba/"
  fi
done
find "\${DESTDIR}\${PREFIX}/share/biloba" -name 'Makefile*' -delete
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/biloba"
install -Dm644 biloba_icon.png "\${DESTDIR}\${PREFIX}/share/pixmaps/biloba.png"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/biloba" "\${DESTDIR}\${PREFIX}/bin/biloba-server" 2>/dev/null || true
fi
`,
    test: elfTest('biloba'),
  },
});
