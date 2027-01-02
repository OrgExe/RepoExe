TERMUX_PKG_HOMEPAGE="https://level0.uk/chroma/"
TERMUX_PKG_DESCRIPTION="Abstract puzzle game for the terminal"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.19"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/c/chroma/chroma_1.19-2.tar.gz"
TERMUX_PKG_SHA256="f1fae7e7c4ca599e9a84ee768ae3df32ea8f58f19b60c5a1211d1434afb6687b"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CFLAGS="${CFLAGS} -O2 -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw"
	export LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	export LIBS="-lncursesw"
	./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin" --datadir="${TERMUX_PREFIX}/share/games" --disable-sdl --enable-curses
}

termux_step_make() {
	unset TARGET_ARCH
	make -j4
}

termux_step_make_install() {
	set -e
	make install DESTDIR="${TERMUX_PKG_MASSAGEDIR}"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/chroma-curses" 2>/dev/null || true
	fi
}
