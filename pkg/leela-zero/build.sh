TERMUX_PKG_HOMEPAGE="https://github.com/gcp/leela-zero"
TERMUX_PKG_DESCRIPTION="Go engine with no human-provided knowledge, modeled after AlphaGo Zero"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.17"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/gcp/leela-zero.git"
TERMUX_PKG_GIT_BRANCH="v0.17"
TERMUX_PKG_DEPENDS="boost, zlib, ocl-icd"
TERMUX_PKG_BUILD_DEPENDS="boost-headers, eigen, opencl-headers"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	sed -i 's/-march=native//g; /add_subdirectory.*gtest/d; s/CMAKE_CXX_STANDARD 14/CMAKE_CXX_STANDARD 17/g; s/-std=c++14/-std=c++17/g' CMakeLists.txt
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
	  arm) ANDROID_ABI="armeabi-v7a" ;;
	  x86_64) ANDROID_ABI="x86_64" ;;
	  i686) ANDROID_ABI="x86" ;;
	esac
	cmake -B build -G Ninja \
	  -DCMAKE_TOOLCHAIN_FILE="${NDK:-/opt/android-ndk}/build/cmake/android.toolchain.cmake" \
	  -DANDROID_ABI="${ANDROID_ABI}" \
	  -DANDROID_PLATFORM=android-24 \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_CXX_STANDARD=17 \
	  -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_CXX_FLAGS="${CXXFLAGS} -std=c++17 -D_LIBCPP_ENABLE_CXX17_REMOVED_UNARY_BINARY_FUNCTION -I${TERMUX_PREFIX}/include/eigen3" \
	  -DCMAKE_EXE_LINKER_FLAGS="-Wl,-rpath=${TERMUX_PREFIX}/lib" \
	  -DUSE_CPU_ONLY=1
}

termux_step_make() {
	cmake --build build -j4 --target leelaz
}

termux_step_make_install() {
	set -e
	install -Dm755 build/leelaz "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/leelaz"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/leelaz" 2>/dev/null || true
	fi
}
