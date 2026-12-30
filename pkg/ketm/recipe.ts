import { defineRecipe, elfTest } from '@core/types.ts';

const MAKE_SETUP = `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
  i686) CLANG_PREFIX="i686-linux-android24" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
export CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
export CXX="\${NDK_BIN}/\${CLANG_PREFIX}-clang++"`;

export default defineRecipe({
  name: 'ketm',
  version: '0.0.6',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Old school 2D-scrolling shooter\n Kill Everything That Moves (KETM) is a classic vertical scrolling shoot-em-up with retro pixel graphics, multiple enemy waves, and boss battles.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://ketm.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/k/ketm/ketm_{version}.orig.tar.gz',
  sha256: '74b825119d64a85bad5351bdaccb560a6cd847bb910313ecfe84d856848f7539',
  build_deps: ['sdl'],
  deps: ['sdl'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `${MAKE_SETUP}
sed -i 's|"data/|"'"\${PREFIX}"'/share/games/ketm/data/|g' *.c *.h
make -j"\${NPROC:-2}" TARGET_ARCH="" CC="\${CC}" CFLAGS="-O2 -fcommon -Wno-implicit-function-declaration -I\${PREFIX}/include -I\${PREFIX}/include/SDL -D_REENTRANT -DDATADIR=\\"\${PREFIX}/share/games/ketm/\\"" LDFLAGS="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lSDL -lm"
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/ketm/data" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 ketm "\${DESTDIR}\${PREFIX}/bin/ketm"
cp -r data/* "\${DESTDIR}\${PREFIX}/share/games/ketm/data/"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/ketm.desktop"
[Desktop Entry]
Type=Application
Name=KETM
Comment=Old school 2D-scrolling shooter
Exec=ketm
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/ketm" 2>/dev/null || true
fi
`,
    test: elfTest('ketm'),
  },
});
