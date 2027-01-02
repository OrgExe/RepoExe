TERMUX_PKG_HOMEPAGE="https://www.dreamchess.org/"
TERMUX_PKG_DESCRIPTION="3D OpenGL chess game with SDL2 interface"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.3.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/dreamchess/dreamchess.git"
TERMUX_PKG_GIT_BRANCH="0.3.0"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer, mesa, libglvnd, glew, libexpat"
TERMUX_PKG_BUILD_DEPENDS="libglvnd-dev"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	export SCCACHE_DISABLE=1
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
	  arm) ANDROID_ABI="armeabi-v7a" ;;
	  x86_64) ANDROID_ABI="x86_64" ;;
	  i686) ANDROID_ABI="x86" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	cmake -B build -G Ninja \
	  -DCMAKE_TOOLCHAIN_FILE="${NDK:-/opt/android-ndk}/build/cmake/android.toolchain.cmake" \
	  -DANDROID_ABI="${ANDROID_ABI}" \
	  -DANDROID_PLATFORM=android-24 \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX}" \
	  -DOPENGL_INCLUDE_DIR="${TERMUX_PREFIX}/include" \
	  -DOPENGL_gl_LIBRARY="${TERMUX_PREFIX}/lib/libGL.so" \
	  -DCMAKE_C_FLAGS="-DSDL_MAIN_HANDLED" \
	  -DCMAKE_CXX_FLAGS="-DSDL_MAIN_HANDLED" \
	  -DCMAKE_POLICY_VERSION_MINIMUM=3.5
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  for bin in dreamchess dreamer; do
	    termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/${bin}" 2>/dev/null || true
	  done
	fi
}
