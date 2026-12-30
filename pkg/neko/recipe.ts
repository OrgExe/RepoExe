import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'neko',
  version: '2.4.1',
  arch: ['aarch64', 'x86_64'],
  section: 'devel',
  interface: 'cli',
  description: 'The Neko VM Language',
  license: 'MIT',
  homepage: 'https://nekovm.org/',
  maintainer: '@SjnExe',
  build_system: 'cmake',
  resources: { zram: 0, swap: 16, tmpfs: 2 },
  source: 'https://github.com/HaxeFoundation/neko/archive/refs/tags/v2-4-1.tar.gz',
  sha256: '702282028190dffa2078b00cca515b8e2ba889186a221df2226d2b6deb3ffaca',
  build_deps: ['libgc', 'mbedtls', 'pcre2', 'zlib'],
  deps: ['libgc', 'mbedtls', 'pcre2', 'zlib'],
  phases: {
    configure: `set -e
NPROC="$(nproc)"
SRC_DIR="$(pwd)"
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/neko-hostbuild-\${TARGET_ARCH}"
rm -rf "\${HOSTBUILD_DIR}"
mkdir -p "\${HOSTBUILD_DIR}"

(
  cd "\${HOSTBUILD_DIR}"
  unset DESTDIR CC CXX CFLAGS CXXFLAGS LDFLAGS CPPFLAGS AR RANLIB STRIP PKG_CONFIG_PATH PKG_CONFIG_LIBDIR
  export PATH="/usr/bin:/bin:/usr/local/bin"
  cmake -G Ninja "\${SRC_DIR}" \\
    -DCMAKE_BUILD_TYPE=Release \\
    -DSTATIC_DEPS=BoehmGC \\
    -DWITH_APACHE=OFF \\
    -DWITH_MYSQL=OFF \\
    -DWITH_SQLITE=OFF \\
    -DWITH_SSL=OFF \\
    -DWITH_UI=OFF \\
    -DWITH_REGEXP=OFF \\
    -DRUN_LDCONFIG=OFF
  cmake --build . -j"\${NPROC}"
)

case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
  x86_64) ANDROID_ABI="x86_64" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac

cmake -B build -G Ninja \\
  -DCMAKE_TOOLCHAIN_FILE="\${NDK:-/opt/android-ndk}/build/cmake/android.toolchain.cmake" \\
  -DANDROID_ABI="\${ANDROID_ABI}" \\
  -DANDROID_PLATFORM=android-24 \\
  -DCMAKE_BUILD_TYPE=Release \\
  -DCMAKE_INSTALL_PREFIX="\${PREFIX}" \\
  -DCMAKE_PREFIX_PATH="\${PREFIX}" \\
  -DCMAKE_FIND_ROOT_PATH="\${PREFIX}" \\
  -DCMAKE_EXE_LINKER_FLAGS="-Wl,-rpath=\${PREFIX}/lib" \\
  -DWITH_APACHE=OFF \\
  -DWITH_MYSQL=OFF \\
  -DWITH_SQLITE=OFF \\
  -DWITH_UI=OFF \\
  -DRUN_LDCONFIG=OFF \\
  -DHOST_NEKO_BIN="\${HOSTBUILD_DIR}/bin"
`,
    make: `set -e
cmake --build build -j"$(nproc)"
`,
    install: `set -e
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/neko-hostbuild-\${TARGET_ARCH}"
DESTDIR="\${DESTDIR}" cmake --install build
if [ ! -e "\${DESTDIR}\${PREFIX}/lib/libneko.so" ]; then
  echo "Error: SOVERSION guard check failed (missing lib/libneko.so)" >&2
  exit 1
fi
rm -rf "\${HOSTBUILD_DIR}"
`,
    test: elfTest(
      'neko',
      `  LD_LIBRARY_PATH="\${PREFIX}/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$BIN_PATH" -version`,
    ),
  },
});
