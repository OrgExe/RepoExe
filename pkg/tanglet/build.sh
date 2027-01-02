TERMUX_PKG_HOMEPAGE="https://gottcode.org/tanglet/"
TERMUX_PKG_DESCRIPTION="Single player word finding game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.6.10"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="git+https://github.com/gottcode/tanglet.git"
TERMUX_PKG_GIT_BRANCH="v1.6.10"
TERMUX_PKG_DEPENDS="qt6-qtbase, zlib"
TERMUX_PKG_BUILD_DEPENDS="qt6-qtbase-cross-tools, qt6-qtbase-gtk-platformtheme, qt6-qttools, qt6-qttools-cross-tools"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	export SCCACHE_DISABLE=1
	mkdir -p build-host
	/usr/bin/g++ -std=c++17 -O2 -fPIC \
	  -I"${TERMUX_PREFIX}/opt/qt6/cross/include/qt6" \
	  -I"${TERMUX_PREFIX}/opt/qt6/cross/include/qt6/QtCore" \
	  tools/wordlist.cpp -o build-host/wordlist \
	  -L"${TERMUX_PREFIX}/opt/qt6/cross/lib" -Wl,-rpath,"${TERMUX_PREFIX}/opt/qt6/cross/lib" -lQt6Core -lz
	/usr/bin/g++ -std=c++17 -O2 -fPIC \
	  -I"${TERMUX_PREFIX}/opt/qt6/cross/include/qt6" \
	  -I"${TERMUX_PREFIX}/opt/qt6/cross/include/qt6/QtCore" \
	  tools/dice.cpp -o build-host/dice \
	  -L"${TERMUX_PREFIX}/opt/qt6/cross/lib" -Wl,-rpath,"${TERMUX_PREFIX}/opt/qt6/cross/lib" -lQt6Core -lz
	sed -i '/^add_subdirectory(tools)/d' CMakeLists.txt
	sed -i \
	  -e "s|\$<SHELL_PATH:\$<TARGET_FILE:wordlist>>|$(pwd)/build-host/wordlist|g" \
	  -e "s|\$<SHELL_PATH:\$<TARGET_FILE:dice>>|$(pwd)/build-host/dice|g" \
	  CMakeLists.txt
	grep -q "build-host/wordlist" CMakeLists.txt
	grep -q "build-host/dice" CMakeLists.txt

	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) TRIPLE="aarch64-linux-android24"; CMAKE_PROC="aarch64" ;;
	  arm) TRIPLE="armv7a-linux-androideabi24"; CMAKE_PROC="armv7-a" ;;
	  x86_64) TRIPLE="x86_64-linux-android24"; CMAKE_PROC="x86_64" ;;
	  i686) TRIPLE="i686-linux-android24"; CMAKE_PROC="i686" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	cmake -B build -G Ninja \
	  -DCMAKE_SYSTEM_NAME=Linux \
	  -DCMAKE_SYSTEM_PROCESSOR="${CMAKE_PROC}" \
	  -DCMAKE_C_COMPILER="${NDK_BIN}/${TRIPLE}-clang" \
	  -DCMAKE_CXX_COMPILER="${NDK_BIN}/${TRIPLE}-clang++" \
	  -DCMAKE_AR="${NDK_BIN}/llvm-ar" \
	  -DCMAKE_RANLIB="${NDK_BIN}/llvm-ranlib" \
	  -DCMAKE_STRIP="${NDK_BIN}/llvm-strip" \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH_MODE_PROGRAM=NEVER \
	  -DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=ONLY \
	  -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=ONLY \
	  -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=ONLY \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX}" \
	  -DQT_HOST_PATH="${TERMUX_PREFIX}/opt/qt6/cross" \
	  -DCMAKE_C_FLAGS="${CFLAGS:-} -I${TERMUX_PREFIX}/include" \
	  -DCMAKE_CXX_FLAGS="${CXXFLAGS:-} -I${TERMUX_PREFIX}/include" \
	  -DCMAKE_EXE_LINKER_FLAGS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	set -e
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tanglet" 2>/dev/null || true
	fi
}
