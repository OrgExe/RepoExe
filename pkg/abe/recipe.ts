import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'abe',
  version: '1.1+dfsg',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'game::platform', 'uitoolkit::sdl', 'role::program'],
  description:
    "Scrolling, platform-jumping, key-collecting game\n Abe's Amazing Adventure is a scrolling platform-jumping game inspired by classic pyramid exploration games.",
  license: 'GPL-2.0-or-later',
  homepage: 'https://abe.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/a/abe/abe_{version}.orig.tar.gz',
  sha256: '7da9e237bd16448b6d9f79193a3898aaef52dd9d2653e30a67b817f6b4d47d48',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer'],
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
"\${CC_BIN}" -O2 -DHAVE_LIBSDL_MIXER=1 -DBASE_DIR="\${PREFIX}/share/abe" \\
  -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/Directories.c src/Editor.c src/Font.c src/Game.c src/Icons.c \\
  src/Image.c src/Main.c src/Map.c src/MapIO.c src/Menu.c \\
  src/Monster.c src/Sound.c src/Splash.c src/Trans.c src/Util.c \\
  -o abe \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 abe "\${DESTDIR}\${PREFIX}/bin/abe"
install -d "\${DESTDIR}\${PREFIX}/share/abe"
cp -R images maps sounds savegame "\${DESTDIR}\${PREFIX}/share/abe/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/abe.desktop"
[Desktop Entry]
Type=Application
Name=Abe's Amazing Adventure
Comment=Scrolling platform-jumping game
Exec=abe
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/abe" 2>/dev/null || true
fi
`,
    test: elfTest('abe'),
  },
});
