import { defineRecipe } from '@core/types.ts';

export default defineRecipe({
  name: 'sdl-gfx',
  version: '2.0.25',
  revision: 2,
  component: 'gui',
  section: 'libs',
  interface: 'gui',
  tags: ['uitoolkit::sdl', 'role::shared-lib'],
  description:
    'Drawing and graphical effects library for SDL 1.2\n SDL_gfx provides graphics drawing primitives, rotozoomer, framerate control, and image filters for SDL 1.2.',
  license: 'Zlib',
  homepage: 'https://www.ferzkopp.net/wordpress/2016/01/02/sdl_gfx-sdl2_gfx/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/s/sdlgfx/sdlgfx_{version}.orig.tar.gz',
  sha256: 'a5a11cc7246e7e30427300022c49b85892ded4484427090496e41faa53bd137e',
  build_deps: ['sdl'],
  deps: ['sdl'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `sed -i 's/-version-info [^ ]*/-avoid-version/g' Makefile.in`,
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
export AR="\${NDK_BIN}/llvm-ar"
export RANLIB="\${NDK_BIN}/llvm-ranlib"
export CFLAGS="\${CFLAGS:-} -O2 -I\${PREFIX}/include -I\${PREFIX}/include/SDL"
export LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"
export SDL_CONFIG="\${PREFIX}/bin/sdl-config"
export CONFIG_SHELL=/bin/bash
bash ./configure --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --disable-mmx --enable-shared --disable-static --with-sdl-prefix="\${PREFIX}"
`,
    make: `make -j"\${NPROC:-2}"`,
    install: `make DESTDIR="\${DESTDIR}" install`,
    test: `test -f "\${PREFIX}/include/SDL/SDL_gfxPrimitives.h" || test -f "\${DESTDIR}\${PREFIX}/include/SDL/SDL_gfxPrimitives.h"
`,
  },
});
