import { defineRecipe, elfTest } from '@core/types.ts';

const AUTOTOOLS_SETUP = `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
export CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
export CXX="\${NDK_BIN}/\${CLANG_PREFIX}-clang++"
export AR="\${NDK_BIN}/llvm-ar"
export RANLIB="\${NDK_BIN}/llvm-ranlib"
export CFLAGS="\${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -I\${PREFIX}/include -I\${PREFIX}/include/SDL2"
export CXXFLAGS="\${CXXFLAGS:-} -O2 -Wno-c++11-narrowing -I\${PREFIX}/include -I\${PREFIX}/include/SDL2"
export LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"`;

export default defineRecipe({
  name: 'freedroid',
  version: '1.9.1',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Clone of Paradroid, a strategic shoot-em-up\n Freedroid is a classic remake of the Commodore 64 game Paradroid where you battle and hijack rogue robots aboard an overrun spaceship.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.freedroid.org/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/f/freedroid/freedroid_{version}.orig.tar.gz',
  sha256: '3f32cb7f13597d2041c7c224aa6bde37537d43eedddc0ec0b9c2b92f386a1ba9',
  build_deps: ['libjpeg-turbo', 'libpng', 'libvorbis', 'sdl2', 'sdl2-image', 'sdl2-mixer', 'zlib'],
  deps: ['libjpeg-turbo', 'libpng', 'libvorbis', 'sdl2', 'sdl2-image', 'sdl2-mixer', 'zlib'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    configure: `${AUTOTOOLS_SETUP}
export CONFIG_SHELL=/bin/bash
if [ ! -f ./configure ]; then
  if [ -f ./autogen.sh ]; then bash ./autogen.sh; else autoreconf -fi; fi
fi
bash ./configure --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --datadir="\${PREFIX}/share"
`,
    make: `make -j"\${NPROC:-2}"`,
    install: `make DESTDIR="\${DESTDIR}" install || exit $?
if [ ! -f "\${DESTDIR}\${PREFIX}/share/applications/freedroid.desktop" ]; then
  install -d "\${DESTDIR}\${PREFIX}/share/applications"
  cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/freedroid.desktop"
[Desktop Entry]
Type=Application
Name=Freedroid
Comment=Clone of Paradroid, a strategic shoot-em-up
Exec=freedroid
Categories=Game;ArcadeGame;
EOF
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/freedroid" 2>/dev/null || true
fi
`,
    test: elfTest('freedroid'),
  },
});
