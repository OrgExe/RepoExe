TERMUX_PKG_HOMEPAGE="https://azahar-emu.org/"
TERMUX_PKG_DESCRIPTION="Nintendo 3DS video game console emulator"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@CosmyBeyondStars"
TERMUX_PKG_VERSION="2127.1.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://github.com/azahar-emu/azahar/releases/download/2127.1.1/azahar-unified-source-2127.1.1.tar.xz"
TERMUX_PKG_SHA256="ec69549178fe097c26f9a9146f57585ae0134e57f9f3d7ccb2309168d2d6659e"
TERMUX_PKG_DEPENDS="boost, cryptopp, faad2, fmt, glslang, jack, libcpufeatures, libenet, libinih, libusb, libx11, libxdmcp, libxext, openal-soft, opengl, openssl, pipewire, portaudio, qt6-qtbase, qt6-qtmultimedia, qt6-qttools, sdl2, spirv-tools, xxhash, zstd"
TERMUX_PKG_BUILD_DEPENDS="boost-headers, catch2, catch2-static, doxygen, extra-cmake-modules, nlohmann-json, qt6-qtbase-cross-tools, qt6-qtbase-gtk-platformtheme, qt6-qtmultimedia-cross-tools, qt6-qttools-cross-tools, rapidjson, robin-map, spirv-headers, vulkan-headers"
TERMUX_PKG_BLACKLISTED_ARCHES="arm, i686"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	export SCCACHE_DISABLE=1
	cmake -B build -G Ninja \
	  -DCMAKE_SYSTEM_NAME=Linux \
	  -DCMAKE_SYSTEM_PROCESSOR="${CMAKE_PROCESSOR}" \
	  -DCMAKE_C_COMPILER="${CC_BIN}" \
	  -DCMAKE_CXX_COMPILER="${CXX_BIN}" \
	  -DCMAKE_AR="${AR_BIN}" \
	  -DCMAKE_C_COMPILER_AR="${AR_BIN}" \
	  -DCMAKE_CXX_COMPILER_AR="${AR_BIN}" \
	  -DCMAKE_RANLIB="${RANLIB_BIN}" \
	  -DCMAKE_STRIP="${STRIP_BIN}" \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH_MODE_PROGRAM=NEVER \
	  -DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=ONLY \
	  -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=ONLY \
	  -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=ONLY \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX}" \
	  -DQT_HOST_PATH="${QT_HOST_PATH}" \
	  -DCMAKE_C_FLAGS="${CFLAGS:-} -I${TERMUX_PREFIX}/include" \
	  -DCMAKE_CXX_FLAGS="${CXXFLAGS:-} -I${TERMUX_PREFIX}/include" \
	  -DCMAKE_EXE_LINKER_FLAGS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib" \
	  -DENABLE_TESTS=OFF \
	  -DUSE_SYSTEM_XXHASH=ON \
	  -DUSE_SYSTEM_SDL2=ON \
	  -DUSE_SYSTEM_BOOST=ON \
	  -DUSE_SYSTEM_OPENSSL=ON \
	  -DUSE_SYSTEM_LIBUSB=ON \
	  -DUSE_SYSTEM_JSON=ON \
	  -DUSE_SYSTEM_FMT=ON \
	  -DUSE_SYSTEM_INIH=ON \
	  -DUSE_SYSTEM_GLSLANG=ON \
	  -DUSE_SYSTEM_ENET=ON \
	  -DUSE_SYSTEM_CRYPTOPP=ON \
	  -DUSE_SYSTEM_OPENAL=ON \
	  -DUSE_SYSTEM_FAAD=ON \
	  -DUSE_SYSTEM_VULKAN_HEADERS=OFF \
	  -DUSE_SYSTEM_SPIRV_HEADERS=ON \
	  -DUSE_SYSTEM_CATCH2=ON \
	  -DENABLE_FFMPEG=OFF \
	  -DUSE_SYSTEM_SPIRV_TOOLS=ON
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	set -e
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
}
