TERMUX_PKG_HOMEPAGE="https://github.com/coelckers/prboom-plus"
TERMUX_PKG_DESCRIPTION="Enhanced Doom source port based on PrBoom"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.6.66"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/coelckers/prboom-plus.git"
TERMUX_PKG_GIT_BRANCH="v2.6.66"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer, sdl2-net, zlib, libmad, fluidsynth, libvorbis, portmidi, mesa"
TERMUX_PKG_BUILD_DEPENDS="libglvnd-dev"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	export SCCACHE_DISABLE=1
	# Build host rdatawad tool for cross-compilation
	cmake -S prboom2 -B host-build -G Ninja \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
	  -DSDL2_INCLUDE_DIR="${TERMUX_PREFIX}/include/SDL2" \
	  -DSDL2_LIBRARY="${TERMUX_PREFIX}/lib/libSDL2.so"
	ninja -C host-build rdatawad

	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
	  arm) ANDROID_ABI="armeabi-v7a" ;;
	  x86_64) ANDROID_ABI="x86_64" ;;
	  i686) ANDROID_ABI="x86" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	cmake -S prboom2 -B build -G Ninja \
	  -DCMAKE_TOOLCHAIN_FILE="${NDK:-/opt/android-ndk}/build/cmake/android.toolchain.cmake" \
	  -DANDROID_ABI="${ANDROID_ABI}" \
	  -DANDROID_PLATFORM=android-24 \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX}" \
	  -DSDL2_INCLUDE_DIR="${TERMUX_PREFIX}/include/SDL2" \
	  -DSDL2_LIBRARY="${TERMUX_PREFIX}/lib/libSDL2.so" \
	  -DSDL2_NET_INCLUDE_DIR="${TERMUX_PREFIX}/include/SDL2" \
	  -DSDL2_NET_LIBRARY="${TERMUX_PREFIX}/lib/libSDL2_net.so" \
	  -DCMAKE_C_FLAGS="-DSDL_MAIN_HANDLED" \
	  -DCMAKE_CXX_FLAGS="-DSDL_MAIN_HANDLED" \
	  -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
	  -DIMPORT_EXECUTABLES="${PWD}/host-build/ImportExecutables.cmake"
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  for bin in prboom-plus prboom-plus-game-server; do
	    termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/${bin}" 2>/dev/null || true
	  done
	fi
}
