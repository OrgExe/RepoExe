TERMUX_PKG_HOMEPAGE="https://cxong.github.io/cdogs-sdl/"
TERMUX_PKG_DESCRIPTION="Classic overhead run-and-gun game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.5.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/cxong/cdogs-sdl.git"
TERMUX_PKG_GIT_BRANCH="2.5.0"
TERMUX_PKG_DEPENDS="sdl2, sdl2-mixer, sdl2-image"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	find . -name CMakeLists.txt -exec sed -i -E 's/-Werror([^=[:alnum:]_-]|$)/\1/g' {} +
}

termux_step_configure() {
	export SCCACHE_DISABLE=1
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
	  arm) ANDROID_ABI="armeabi-v7a" ;;
	  x86_64) ANDROID_ABI="x86_64" ;;
	  i686) ANDROID_ABI="x86" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	cmake -S . -B build -G Ninja \
	  -DCMAKE_TOOLCHAIN_FILE="${NDK:-/opt/android-ndk}/build/cmake/android.toolchain.cmake" \
	  -DANDROID_ABI="${ANDROID_ABI}" \
	  -DANDROID_PLATFORM=android-24 \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX}" \
	  -DBUILD_EDITOR=OFF \
	  -DCDOGS_DATA_DIR="${TERMUX_PREFIX}/" \
	  -DSDL2_INCLUDE_DIR="${TERMUX_PREFIX}/include/SDL2" \
	  -DSDL2_LIBRARY="${TERMUX_PREFIX}/lib/libSDL2.so" \
	  -DCMAKE_C_FLAGS="-Wno-error"
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install || exit $?
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/cdogs-sdl" 2>/dev/null || true
	fi
}
