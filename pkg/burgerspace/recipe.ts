import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'burgerspace',
  version: '1.10.0',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'BurgerTime clone arcade game\n BurgerSpace is a classic arcade game where Chef Peter Pepper assembles giant hamburgers while dodging hot dogs, eggs, and pickles using pepper shakes.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://sarrazip.com/dev/burgerspace.html',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/b/burgerspace/burgerspace_{version}.orig.tar.gz',
  sha256: 'ccb8320a7189f6d19a63f14794fbf811c6a3ba31ffd00a54853b7912c0a8cda3',
  build_deps: ['flatzebra', 'sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-gfx', 'sdl2-ttf'],
  deps: ['flatzebra', 'sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-gfx', 'sdl2-ttf'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `sed -i '1i #include <sstream>' src/BurgerSpaceEngine.cpp
`,
    configure: `NDK="\${NDK:-/opt/android-ndk}"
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
export CPPFLAGS="\${CPPFLAGS:-} -I\${PREFIX}/include -I\${PREFIX}/include/SDL2"
export CXXFLAGS="\${CXXFLAGS:-} -O2 -I\${PREFIX}/include -I\${PREFIX}/include/SDL2"
export LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"
export PKG_CONFIG_LIBDIR="\${PREFIX}/lib/pkgconfig:\${PREFIX}/share/pkgconfig"
export PKG_CONFIG_SYSROOT_DIR=""
export CONFIG_SHELL=/bin/bash
BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
bash ./configure --build="\${BUILD_TRIPLE}" --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --datadir="\${PREFIX}/share"
`,
    make: `make -j"\${NPROC:-2}"`,
    install: `make DESTDIR="\${DESTDIR}" install || exit $?
if [ ! -f "\${DESTDIR}\${PREFIX}/share/applications/burgerspace.desktop" ]; then
  install -d "\${DESTDIR}\${PREFIX}/share/applications"
  cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/burgerspace.desktop"
[Desktop Entry]
Type=Application
Name=BurgerSpace
Comment=BurgerTime clone arcade game
Exec=burgerspace
Categories=Game;ArcadeGame;
EOF
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/burgerspace" 2>/dev/null || true
fi
`,
    test: elfTest('burgerspace'),
  },
});
