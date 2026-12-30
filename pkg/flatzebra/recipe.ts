import { defineRecipe } from '@core/types.ts';

export default defineRecipe({
  name: 'flatzebra',
  version: '0.2.0',
  revision: 1,
  component: 'gui',
  section: 'libs',
  interface: 'gui',
  tags: ['uitoolkit::sdl', 'role::shared-lib'],
  description:
    'Generic 2D game engine library based on SDL2\n Flatzebra is a C++ game engine library used by Pierre Sarrazin games (such as BurgerSpace and Batrachians), providing double buffering, sprites, and sound helpers on top of SDL2.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://sarrazip.com/dev/burgerspace.html',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/f/flatzebra/flatzebra_{version}.orig.tar.gz',
  sha256: '2371a2b885ce173a8a5d2d2d63e4916d06d301c9a7d624b6212ad5534e7c31dc',
  build_deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-gfx', 'sdl2-ttf'],
  deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-gfx', 'sdl2-ttf'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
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
bash ./configure --build="\${BUILD_TRIPLE}" --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --enable-shared --disable-static
if [ "\${TARGET_ARCH:-}" = "arm" ]; then
  RT_LIB="$("\${CXX}" -print-libgcc-file-name)"
  sed -i "s|-l:libunwind.a|-l:libunwind.a \${RT_LIB}|g" libtool
fi
`,
    make: `make -j"\${NPROC:-2}"`,
    install: `make DESTDIR="\${DESTDIR}" install || exit $?`,
    test: `test -f "\${PREFIX}/lib/pkgconfig/flatzebra-0.2.pc" || test -f "\${DESTDIR}\${PREFIX}/lib/pkgconfig/flatzebra-0.2.pc"
`,
  },
});
