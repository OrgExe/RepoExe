import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'geki3',
  version: '1.0.3',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::xlib', 'role::program'],
  description:
    'R-Type-like horizontal shoot-em-up game\n Geki3 (KXL) is a classic 2D horizontal scrolling space shooter built on libKXL featuring power-ups, bosses, and arcade sound effects.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/geki3',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/g/geki3/geki3_{version}.orig.tar.gz',
  sha256: '5308488d3c31731c75d671d9a6b61ebcfc7e97c651a76f0ef869c8aa3a3865f8',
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
CFLAGS="\${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -Wno-int-conversion -I\${PREFIX}/include -DDATA_PATH=\\"\${PREFIX}/share/games/geki3\\" -DBMP_PATH=\\"\${PREFIX}/share/games/geki3/bmp\\" -DWAV_PATH=\\"\${PREFIX}/share/games/geki3/wav\\" -DTITLE=\\"Geki3\\""
LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"
"\${CC}" \${CFLAGS} \${LDFLAGS} -o src/geki3 src/boss.c src/misc.c src/game.c src/main.c src/opening.c src/load.c src/my.c src/ranking.c src/your.c -lKXL -lX11 -lm
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/geki3/bmp" "\${DESTDIR}\${PREFIX}/share/games/geki3/wav" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 src/geki3 "\${DESTDIR}\${PREFIX}/bin/geki3"
cp -f data/*.dat "\${DESTDIR}\${PREFIX}/share/games/geki3/"
cp -f bmp/*.bmp "\${DESTDIR}\${PREFIX}/share/games/geki3/bmp/"
cp -f wav/*.wav "\${DESTDIR}\${PREFIX}/share/games/geki3/wav/"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/geki3.desktop"
[Desktop Entry]
Type=Application
Name=Geki3
Comment=Horizontal scrolling shoot-em-up game
Exec=geki3
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/geki3" 2>/dev/null || true
fi
`,
    test: elfTest('geki3'),
  },
});
