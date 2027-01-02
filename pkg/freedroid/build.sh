TERMUX_PKG_HOMEPAGE="https://www.freedroid.org/"
TERMUX_PKG_DESCRIPTION="Clone of Paradroid, a strategic shoot-em-up"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.9.1"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/f/freedroid/freedroid_1.9.1.orig.tar.gz"
TERMUX_PKG_SHA256="3f32cb7f13597d2041c7c224aa6bde37537d43eedddc0ec0b9c2b92f386a1ba9"
TERMUX_PKG_DEPENDS="libjpeg-turbo, libpng, libvorbis, sdl2, sdl2-image, sdl2-mixer, zlib"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	export AR="${NDK_BIN}/llvm-ar"
	export RANLIB="${NDK_BIN}/llvm-ranlib"
	export CFLAGS="${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL2"
	export CXXFLAGS="${CXXFLAGS:-} -O2 -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL2"
	export LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	export CONFIG_SHELL=/bin/bash
	if [ ! -f ./configure ]; then
	  if [ -f ./autogen.sh ]; then bash ./autogen.sh; else autoreconf -fi; fi
	fi
	bash ./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin" --datadir="${TERMUX_PREFIX}/share"
}

termux_step_make() {
	make -j"${NPROC:-2}"
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install || exit $?
	if [ ! -f "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/freedroid.desktop" ]; then
	  install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	  cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/freedroid.desktop"
[Desktop Entry]
Type=Application
Name=Freedroid
Comment=Clone of Paradroid, a strategic shoot-em-up
Exec=freedroid
Categories=Game;ArcadeGame;
EOF
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/freedroid" 2>/dev/null || true
	fi
}
