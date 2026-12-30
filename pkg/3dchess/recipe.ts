import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: '3dchess',
  version: '0.8.1',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::board', 'game::board::chess', 'interface::x11', 'role::program'],
  description:
    '3D chess for X11\n 3Dc is a classic 3D chess game played across three stacked 8x8 boards with an X11/Xaw interface and AI opponent.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.ibiblio.org/pub/Linux/games/strategy/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/3/3dchess/3dchess_{version}.orig.tar.gz',
  sha256: '6fb21bb39aecb7f45e354648917a78db12d1046eee529d748b89d2240ee10148',
  build_deps: ['libx11', 'libxaw', 'libxext', 'libxmu', 'libxpm', 'libxt'],
  deps: ['libx11', 'libxaw', 'libxext', 'libxmu', 'libxpm', 'libxt'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `sed -i 's/\\bint bg;/Pixel bg;/' src/xif.c
`,
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
X_CFLAGS="$(pkg-config --cflags x11 xaw7 xext xmu xpm xt 2>/dev/null || echo "-I\${PREFIX}/include")"
X_LIBS="$(pkg-config --libs x11 xaw7 xext xmu xpm xt 2>/dev/null || echo "-L\${PREFIX}/lib -lXpm -lXaw -lXmu -lXext -lXt -lX11")"
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \\
  -DHAVE_UNISTD_H -DUNDO_ANY_MOVE -DVERSION=\\"0.8.1\\" \\
  -Iinclude \${X_CFLAGS} \${CFLAGS:-} \\
  src/init.c src/main.c src/engine.c src/piece.c src/stack.c \\
  src/ai.c src/xif.c src/xnet.c src/callbaks.c src/DrawingA.c \\
  -o 3Dc \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${X_LIBS} -lm
`,
    install: `install -Dm755 3Dc "\${DESTDIR}\${PREFIX}/bin/3Dc"
ln -sf 3Dc "\${DESTDIR}\${PREFIX}/bin/3dchess"
install -d "\${DESTDIR}\${PREFIX}/share/doc/3dchess"
if [ -f 3Dc-rules.html ]; then install -m644 3Dc-rules.html "\${DESTDIR}\${PREFIX}/share/doc/3dchess/"; fi
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/3dchess.desktop"
[Desktop Entry]
Type=Application
Name=3D Chess
Comment=3D chess game for X11
Exec=3Dc
Categories=Game;BoardGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/3Dc" 2>/dev/null || true
fi
`,
    test: elfTest('3Dc'),
  },
});
