TERMUX_PKG_HOMEPAGE="https://github.com/AMDmi3/cavezofphear"
TERMUX_PKG_DESCRIPTION="Boulder Dash / Digger-like game for consoles and terminals"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.6.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/AMDmi3/cavezofphear.git"
TERMUX_PKG_GIT_BRANCH="0.6.2"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	NDK="${NDK:-/opt/android-ndk}"
	ANDROID_ABI="arm64-v8a"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
	  arm) ANDROID_ABI="armeabi-v7a" ;;
	  x86_64) ANDROID_ABI="x86_64" ;;
	  i686) ANDROID_ABI="x86" ;;
	esac
	cmake -B build -G Ninja \
	  -DCMAKE_TOOLCHAIN_FILE="${NDK}/build/cmake/android.toolchain.cmake" \
	  -DANDROID_ABI="${ANDROID_ABI}" \
	  -DANDROID_PLATFORM=android-24 \
	  -DCMAKE_C_FLAGS="${CFLAGS} -I${TERMUX_PREFIX}/include" \
	  -DCMAKE_EXE_LINKER_FLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib" \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCURSES_INCLUDE_PATH="${TERMUX_PREFIX}/include" \
	  -DCURSES_CURSES_LIBRARY="${TERMUX_PREFIX}/lib/libncursesw.so" \
	  -DCURSES_NCURSES_LIBRARY="${TERMUX_PREFIX}/lib/libncursesw.so" \
	  -DSYSTEMWIDE=ON \
	  -DWITH_MANPAGE=OFF
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	set -e
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/phear" 2>/dev/null || true
	fi
}
