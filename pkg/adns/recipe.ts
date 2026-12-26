import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'adns',
  version: '1.7.0',
  revision: 1,
  auto_update: false,
  section: 'libs',
  interface: 'cli',
  tags: ['role::shared-lib', 'protocol::dns'],
  description:
    'Asynchronous-capable DNS client library and utilities\n GNU adns is an easy-to-use asynchronous DNS resolver library for C programs.',
  license: 'GPL-3.0-or-later',
  homepage: 'https://www.chiark.greenend.org.uk/~ian/adns/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/a/adns/adns_{version}.orig.tar.xz',
  sha256: '6090eb3be6f053726bcadec12794577a18384f0cdb08d77c9da1bf02acbd4f97',
  phases: {
    configure: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
esac
export CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
export AR="\${NDK_BIN}/llvm-ar"
export RANLIB="\${NDK_BIN}/llvm-ranlib"
export CFLAGS="\${CFLAGS} -O2 -fPIC"
export LDFLAGS="\${LDFLAGS}"
./configure --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --libdir="\${PREFIX}/lib" --includedir="\${PREFIX}/include" --enable-dynamic=elf
`,
    make: `unset TARGET_ARCH
make -j4
`,
    install: `set -e
mkdir -p "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/lib" "\${DESTDIR}\${PREFIX}/include"
make install DESTDIR="" bindir="\${DESTDIR}\${PREFIX}/bin" libdir="\${DESTDIR}\${PREFIX}/lib" includedir="\${DESTDIR}\${PREFIX}/include"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/"* "\${DESTDIR}\${PREFIX}/lib/"*.so* 2>/dev/null || true
fi
`,
    test: elfTest('adnshost'),
  },
});
