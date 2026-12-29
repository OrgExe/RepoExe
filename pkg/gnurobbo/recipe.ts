import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'gnurobbo',
  version: '0.68+dfsg',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'role::program'],
  description:
    'Logic game ported from ATARI XE/XL\n GNU Robbo is a classic puzzle game where you collect screws and reach the capsule while dodging enemies and traps across hundreds of levels.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://gnurobbo.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/g/gnurobbo/gnurobbo_{version}.orig.tar.bz2',
  sha256: '5a542aa210744ec600b232b02fdd1b7f8b03684f8ad92e1d48d8d0a32bbf69d6',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-ttf'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-ttf'],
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
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer SDL_ttf 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer SDL_ttf 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer -lSDL_ttf")"
"\${CC_BIN}" -O2 -fcommon -DPLATFORM_PC -DVERSION=\\"0.68\\" -DPACKAGE_DATA_DIR=\\"\${PREFIX}/share/gnurobbo\\" \\
  -DUSE_PIXMAP_FONT -DHAVE_MUSIC -DHAVE_DESIGNER \\
  -I. \${SDL_CFLAGS} \${CFLAGS:-} \\
  *.c \\
  -o gnurobbo \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 gnurobbo "\${DESTDIR}\${PREFIX}/bin/gnurobbo"
install -d "\${DESTDIR}\${PREFIX}/share/gnurobbo"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/gnurobbo/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/gnurobbo.desktop"
[Desktop Entry]
Type=Application
Name=GNU Robbo
Comment=Classic ATARI XE/XL logic puzzle game
Exec=gnurobbo
Categories=Game;LogicGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/gnurobbo" 2>/dev/null || true
fi
`,
    test: elfTest('gnurobbo'),
  },
});
