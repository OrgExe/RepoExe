import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'penguin-command',
  version: '1.6.11',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Missile command clone\n Penguin Command is a clone of the classic Missile Command arcade game with enhanced graphics, sound, and music.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.linux-games.com/penguin-command/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source:
    'https://deb.debian.org/debian/pool/main/p/penguin-command/penguin-command_{version}.orig.tar.gz',
  sha256: '659c7b5f3f968f386e820cf7387d88c0a61c17dfbdb005bd85f8e93c537e89d6',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer', 'zlib'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'zlib'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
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
"\${CC_BIN}" -O2 -Wno-implicit-function-declaration -DDATADIR=\\"\${PREFIX}/share/penguin-command\\" -DHAVE_LIBSDL_MIXER=1 \\
  -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/main.c src/game.c src/gfx.c src/missile.c src/shot.c src/shot2.c \\
  src/explosion.c src/SFont.c src/wave.c src/sound.c src/bomb.c \\
  src/options.c src/mouse.c src/joystick.c src/SDL_gfxPrimitives.c \\
  -o penguin-command \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lz -lm
`,
    install: `install -Dm755 penguin-command "\${DESTDIR}\${PREFIX}/bin/penguin-command"
install -d "\${DESTDIR}\${PREFIX}/share/penguin-command"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/penguin-command/"
install -Dm644 penguin-command.6 "\${DESTDIR}\${PREFIX}/share/man/man6/penguin-command.6"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/penguin-command.desktop"
[Desktop Entry]
Type=Application
Name=Penguin Command
Comment=Missile Command clone
Exec=penguin-command
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/penguin-command" 2>/dev/null || true
fi
`,
    test: elfTest('penguin-command'),
  },
});
