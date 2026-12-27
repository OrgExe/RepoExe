import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'azahar',
  version: '2127.1.1',
  revision: 0,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  arches: ['aarch64', 'x86_64'],
  tags: ['game::emulator', 'uitoolkit::qt', 'interface::x11', 'role::program'],
  description:
    'Nintendo 3DS video game console emulator\n Azahar is an open-source Nintendo 3DS emulator built on Qt6.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://azahar-emu.org/',
  maintainer: '@CosmyBeyondStars',
  build_system: 'custom',
  source:
    'https://github.com/azahar-emu/azahar/releases/download/{version}/azahar-unified-source-{version}.tar.xz',
  sha256: 'ec69549178fe097c26f9a9146f57585ae0134e57f9f3d7ccb2309168d2d6659e',
  patches: ['0001-fix-for-termux.patch'],
  build_deps: [
    'boost',
    'boost-headers',
    'cryptopp',
    'doxygen',
    'extra-cmake-modules',
    'faad2',
    'fmt',
    'glslang',
    'jack',
    'libcpufeatures',
    'libenet',
    'libinih',
    'libusb',
    'libx11',
    'libxdmcp',
    'libxext',
    'nlohmann-json',
    'openal-soft',
    'opengl',
    'openssl',
    'pipewire',
    'portaudio',
    'qt6-qtbase',
    'qt6-qtbase-cross-tools',
    'qt6-qtbase-gtk-platformtheme',
    'qt6-qtmultimedia',
    'qt6-qtmultimedia-cross-tools',
    'qt6-qttools',
    'qt6-qttools-cross-tools',
    'rapidjson',
    'robin-map',
    'sdl2',
    'spirv-headers',
    'spirv-tools',
    'vulkan-headers',
    'xxhash',
    'zstd',
  ],
  deps: [
    'boost',
    'cryptopp',
    'faad2',
    'fmt',
    'glslang',
    'jack',
    'libcpufeatures',
    'libenet',
    'libinih',
    'libusb',
    'libx11',
    'libxdmcp',
    'libxext',
    'openal-soft',
    'opengl',
    'openssl',
    'pipewire',
    'portaudio',
    'qt6-qtbase',
    'qt6-qtmultimedia',
    'qt6-qttools',
    'sdl2',
    'spirv-tools',
    'xxhash',
    'zstd',
  ],
  heavy_build: true,
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    configure: `set -e
export SCCACHE_DISABLE=1
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) TRIPLE="aarch64-linux-android24"; CMAKE_PROC="aarch64" ;;
  x86_64) TRIPLE="x86_64-linux-android24"; CMAKE_PROC="x86_64" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cmake -B build -G Ninja \\
  -DCMAKE_SYSTEM_NAME=Linux \\
  -DCMAKE_SYSTEM_PROCESSOR="\${CMAKE_PROC}" \\
  -DCMAKE_C_COMPILER="\${NDK_BIN}/\${TRIPLE}-clang" \\
  -DCMAKE_CXX_COMPILER="\${NDK_BIN}/\${TRIPLE}-clang++" \\
  -DCMAKE_AR="\${NDK_BIN}/llvm-ar" \\
  -DCMAKE_C_COMPILER_AR="\${NDK_BIN}/llvm-ar" \\
  -DCMAKE_CXX_COMPILER_AR="\${NDK_BIN}/llvm-ar" \\
  -DCMAKE_RANLIB="\${NDK_BIN}/llvm-ranlib" \\
  -DCMAKE_STRIP="\${NDK_BIN}/llvm-strip" \\
  -DCMAKE_BUILD_TYPE=Release \\
  -DCMAKE_INSTALL_PREFIX="\${PREFIX}" \\
  -DCMAKE_FIND_ROOT_PATH="\${PREFIX}" \\
  -DCMAKE_FIND_ROOT_PATH_MODE_PROGRAM=NEVER \\
  -DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=ONLY \\
  -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=ONLY \\
  -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=ONLY \\
  -DCMAKE_PREFIX_PATH="\${PREFIX}" \\
  -DQT_HOST_PATH="\${PREFIX}/opt/qt6/cross" \\
  -DCMAKE_C_FLAGS="\${CFLAGS:-} -I\${PREFIX}/include" \\
  -DCMAKE_CXX_FLAGS="\${CXXFLAGS:-} -I\${PREFIX}/include" \\
  -DCMAKE_EXE_LINKER_FLAGS="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib" \\
  -DENABLE_TESTS=OFF \\
  -DMCL_TESTS=OFF \\
  -DDYNARMIC_TESTS=OFF \\
  -DCMAKE_DISABLE_FIND_PACKAGE_Catch2=ON \\
  -DUSE_SYSTEM_XXHASH=ON \\
  -DUSE_SYSTEM_SDL2=ON \\
  -DUSE_SYSTEM_BOOST=ON \\
  -DUSE_SYSTEM_OPENSSL=ON \\
  -DUSE_SYSTEM_LIBUSB=ON \\
  -DUSE_SYSTEM_JSON=ON \\
  -DUSE_SYSTEM_FMT=ON \\
  -DUSE_SYSTEM_INIH=ON \\
  -DUSE_SYSTEM_GLSLANG=ON \\
  -DUSE_SYSTEM_ENET=ON \\
  -DUSE_SYSTEM_CRYPTOPP=ON \\
  -DUSE_SYSTEM_OPENAL=ON \\
  -DUSE_SYSTEM_FAAD=ON \\
  -DUSE_SYSTEM_VULKAN_HEADERS=OFF \\
  -DUSE_SYSTEM_SPIRV_HEADERS=ON \\
  -DUSE_SYSTEM_CATCH2=ON \\
  -DENABLE_FFMPEG=OFF \\
  -DUSE_SYSTEM_SPIRV_TOOLS=ON
`,
    make: `ninja -C build -j4
`,
    install: `set -e
DESTDIR="\${DESTDIR}" ninja -C build install
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  for bin in "\${DESTDIR}\${PREFIX}/bin/"*; do
    [ -f "$bin" ] && termux-elf-cleaner "$bin" 2>/dev/null || true
  done
fi
`,
    test: elfTest('azahar'),
  },
});
