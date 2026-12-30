import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'geki2',
  version: '2.0.8',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::xlib', 'role::program'],
  description:
    'Xenon-like vertical shoot-em-up game\n Geki2 (KXL) is a classic 2D vertical scrolling space shooter built on libKXL with fast wave action, boss fights, and retro sound effects.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/geki2',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/g/geki2/geki2_{version}.orig.tar.gz',
  sha256: 'aac1767b42af6fe6366340a1b25b100a806e8e0e20764c71ccf6c8ee3eb90ca7',
  build_deps: ['kxl', 'libx11', 'pulseaudio'],
  deps: ['kxl', 'libx11', 'pulseaudio'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
  i686) CLANG_PREFIX="i686-linux-android24" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
sed -i 's|\\bint ScoreRanking\\b|void ScoreRanking|g' src/*.c src/*.h
CFLAGS="\${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -Wno-int-conversion -I\${PREFIX}/include -DDATA_PATH=\\"\${PREFIX}/share/games/geki2\\" -DBMP_PATH=\\"\${PREFIX}/share/games/geki2/bmp\\" -DWAV_PATH=\\"\${PREFIX}/share/games/geki2/wav\\" -DTITLE=\\"Geki2\\""
LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"
"\${CC}" \${CFLAGS} \${LDFLAGS} -o src/geki2 src/boss.c src/misc.c src/game.c src/main.c src/opening.c src/load.c src/my.c src/ranking.c src/your.c -lKXL -lX11 -lm
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/geki2/bmp" "\${DESTDIR}\${PREFIX}/share/games/geki2/wav" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 src/geki2 "\${DESTDIR}\${PREFIX}/bin/geki2"
cp -f data/*.dat "\${DESTDIR}\${PREFIX}/share/games/geki2/"
cp -f bmp/*.bmp "\${DESTDIR}\${PREFIX}/share/games/geki2/bmp/"
cp -f wav/*.wav "\${DESTDIR}\${PREFIX}/share/games/geki2/wav/"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/geki2.desktop"
[Desktop Entry]
Type=Application
Name=Geki2
Comment=Vertical scrolling shoot-em-up game
Exec=geki2
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/geki2" 2>/dev/null || true
fi
`,
    test: elfTest('geki2'),
  },
});
