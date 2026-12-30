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
  name: 'flobopuyo',
  version: '0.20',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'role::program'],
  description:
    'Clone of the Puyo Puyo game\n FloboPuyo is a colorful falling-block puzzle game inspired by Puyo Puyo, supporting two-player and vs-AI matches with charming animations and audio.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://web.archive.org/web/20190825165927/http://www.fovea.cc/flobopuyo-en',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/f/flobopuyo/flobopuyo_{version}.orig.tar.gz',
  sha256: 'bcad1be163b597b71d7dec33891e96fae85a0c09ecba6b7e70707d30af1eceb2',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `${MAKE_SETUP}
cat <<EOF > "\${TMPDIR:-/tmp}/sdl-config-wrap"
#!/bin/sh
exec /bin/sh "\${PREFIX}/bin/sdl-config" "\\$@"
EOF
chmod +x "\${TMPDIR:-/tmp}/sdl-config-wrap"
sed -i 's|bool PuyoPuyo::isFalling();|bool isFalling();|g' PuyoGame.h
sed -i '1i #include <stdint.h>' PuyoGame.cpp
sed -i 's|(PuyoState)(int)(sequenceItems.getElementAt(sequence))|(PuyoState)(intptr_t)(sequenceItems.getElementAt(sequence))|g' PuyoGame.cpp
sed -i 's|if (markedPuyo->getPuyoState() == PUYO_MARKED) {|if (markedPuyo != NULL \\&\\& markedPuyo->getPuyoState() == PUYO_MARKED) {|' PuyoGame.cpp
sed -i 's|dataFolder = DATADIR;|dataFolder = "'"\${PREFIX}"'/share/games/flobopuyo";|g' main.cpp
sed -i 's|fprintf(stderr, "elt\\[%d\\]=%d ", i, (int)getElementAt(i));|fprintf(stderr, "elt[%d]=%p ", i, getElementAt(i));|g' IosVector.cpp
sed -i 's|&& g++ |\\&\\& $(CXX) |g' Makefile
sed -i 's|^CFLAGS=.*|CFLAGS= -O2 -std=c++03 -Wno-c++11-narrowing -I\${PREFIX}/include -I\${PREFIX}/include/SDL|' Makefile
make -j"\${NPROC:-2}" TARGET_ARCH="" SDL_CONFIG="\${TMPDIR:-/tmp}/sdl-config-wrap" CC="\${CXX}" CXX="\${CXX}" ENABLE_AUDIO=true ENABLE_OPENGL=false PREFIX="\${PREFIX}" DATADIR="\${PREFIX}/share/games/flobopuyo" LDFLAGS="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lSDL_image -lSDL_mixer -lSDL -lm"
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/flobopuyo" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 flobopuyo "\${DESTDIR}\${PREFIX}/bin/flobopuyo"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/games/flobopuyo/"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/flobopuyo.desktop"
[Desktop Entry]
Type=Application
Name=FloboPuyo
Comment=Clone of the Puyo Puyo game
Exec=flobopuyo
Categories=Game;LogicGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/flobopuyo" 2>/dev/null || true
fi
`,
    test: elfTest('flobopuyo'),
  },
});
