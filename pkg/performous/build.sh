TERMUX_PKG_HOMEPAGE="https://performous.org/"
TERMUX_PKG_DESCRIPTION="Karaoke, band, and dancing game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.4.0"
TERMUX_PKG_SRCURL="git+https://github.com/performous/performous.git"
TERMUX_PKG_GIT_BRANCH="1.4.0"
TERMUX_PKG_DEPENDS="aubio, boost, ffmpeg, fmt, fontconfig, glib, libcairo, libepoxy, libglibmm-2.68, libglvnd, libicu, libjpeg-turbo, libpng, librsvg, libsigc++-3.0, libxml++-5.0, mesa, pango, portaudio, portmidi, sdl2, zlib"
TERMUX_PKG_BUILD_DEPENDS="boost-headers, glm, libglvnd-dev, nlohmann-json"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	find . -name CMakeLists.txt -exec sed -i -E 's/-Werror([^=[:alnum:]_-]|$)/\1/g' {} +
	sed -i 's/\(find_path(${TERMUX_PREFIX}_INCLUDE_DIR .*\))/\1 NO_CMAKE_FIND_ROOT_PATH)/' cmake/Modules/LibFetchMacros.cmake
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
	  -DPERFORMOUS_VERSION="${PKG_VERSION:-1.4.0}" \
	  -DPERFORMOUS_WERROR=OFF \
	  -DENABLE_WEBSERVER=OFF \
	  -DENABLE_WEBCAM=OFF \
	  -DENABLE_MIDI=ON \
	  -DUSE_BOOST_FS=OFF \
	  -DSDL2_INCLUDE_DIR="${TERMUX_PREFIX}/include/SDL2" \
	  -DSDL2_LIBRARY="${TERMUX_PREFIX}/lib/libSDL2.so" \
	  -DCMAKE_CXX_FLAGS="-Wno-error -DSDL_MAIN_HANDLED"
	for ced_util in build/_deps/ced-src/util/string_util.h build/game/ced-src-src/util/string_util.h; do
	  if [ -f "${ced_util}" ]; then
	    sed -i 's/inline void\* memrchr(/inline void* ced_memrchr_unused(/' "${ced_util}"
	  fi
	done
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install || exit $?
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/performous" 2>/dev/null || true
	fi
}
