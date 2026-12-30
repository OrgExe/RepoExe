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
  name: 'mirrormagic',
  version: '3.3.1+dfsg1',
  revision: 3,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'role::program'],
  description:
    'Shoot around obstacles to collect energy using your beam\n Mirror Magic is a classic puzzle game inspired by Deflektor where you rotate mirrors to guide a laser beam around obstacles and collect gems.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.artsoft.org/mirrormagic/',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/m/mirrormagic/mirrormagic_{version}.orig.tar.xz',
  sha256: '56cbc7887ef2c28c3c86ad37631566b14cd18cf571f956c9336f8dbec85b5ff8',
  build_deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-net', 'zlib'],
  deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-net', 'zlib'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `${MAKE_SETUP}
cat <<EOF > "\${TMPDIR:-/tmp}/sdl2-config-wrap"
#!/bin/sh
exec /bin/sh "\${PREFIX}/bin/sdl2-config" "\\$@"
EOF
chmod +x "\${TMPDIR:-/tmp}/sdl2-config-wrap"
sed -i "s|sdl2-config|\${TMPDIR:-/tmp}/sdl2-config-wrap|g" src/Makefile* 2>/dev/null || true
sed -i 's|defined(__ANDROID__)|0|g' src/libgame/platform.h 2>/dev/null || true
sed -i 's|defined(PLATFORM_ANDROID)|0|g' src/libgame/setup.c 2>/dev/null || true
make -j1 TARGET_ARCH="" TARGET=sdl2 PROGBASE=mirrormagic CC="\${CC}" AR="\${NDK_BIN}/llvm-ar" RANLIB="\${NDK_BIN}/llvm-ranlib" EXTRA_CFLAGS="-O2 -fcommon -Wno-implicit-function-declaration -I\${PREFIX}/include -I\${PREFIX}/include/SDL2" EXTRA_LDFLAGS="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib" RO_GAME_DIR="\${PREFIX}/share/games/mirrormagic" RW_GAME_DIR="~/.mirrormagic" all
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/mirrormagic" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 mirrormagic "\${DESTDIR}\${PREFIX}/bin/mirrormagic.bin"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/bin/mirrormagic"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="\${PREFIX:-/data/data/com.termux/files/usr}"
cd "\${APP_PREFIX}/share/games/mirrormagic" && exec "\${APP_PREFIX}/bin/mirrormagic.bin" -b "\${APP_PREFIX}/share/games/mirrormagic" "$@"
EOF
chmod 755 "\${DESTDIR}\${PREFIX}/bin/mirrormagic"
for d in graphics levels music sounds; do
  if [ -d "$d" ]; then cp -R "$d" "\${DESTDIR}\${PREFIX}/share/games/mirrormagic/"; fi
done
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/mirrormagic.desktop"
[Desktop Entry]
Type=Application
Name=Mirror Magic
Comment=Shoot around obstacles using your beam
Exec=mirrormagic
Categories=Game;LogicGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/mirrormagic.bin" 2>/dev/null || true
fi
`,
    test: elfTest('mirrormagic.bin'),
  },
});
