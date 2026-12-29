import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'meritous',
  version: '1.5',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::adventure', 'game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Action-adventure dungeon crawl game\n Meritous is an action-adventure game set in a procedurally generated labyrinth where you fight monsters using your PSI weapon.',
  license: 'GPL-3.0-or-later',
  homepage: 'https://gitlab.com/meritous',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/m/meritous/meritous_{version}.orig.tar.gz',
  sha256: 'ed513a9210fbd0c88de5ca6b899af06d776e5da2e5ae6d97a7a09d68a76b49d7',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer', 'zlib'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'zlib'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `sed -i '1i #include <locale.h>' src/levelblit.c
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
"\${CC_BIN}" -O2 -DDATADIR=\\"\${PREFIX}/share/meritous\\" -DLOCALEDIR=\\"\${PREFIX}/share/locale\\" \\
  -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/levelblit.c src/mapgen.c src/demon.c src/gamemap.c src/tiles.c \\
  src/save.c src/help.c src/audio.c src/boss.c src/ending.c src/i18n.c \\
  -o meritous \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lz -lm
`,
    install: `install -Dm755 meritous "\${DESTDIR}\${PREFIX}/bin/meritous"
install -d "\${DESTDIR}\${PREFIX}/share/meritous"
cp -R dat/* "\${DESTDIR}\${PREFIX}/share/meritous/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/meritous.desktop"
[Desktop Entry]
Type=Application
Name=Meritous
Comment=Action-adventure dungeon crawl game
Exec=meritous
Categories=Game;AdventureGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/meritous" 2>/dev/null || true
fi
`,
    test: elfTest('meritous'),
  },
});
