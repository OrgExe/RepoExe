TERMUX_PKG_HOMEPAGE="https://www.zap.org.au/projects/trader/"
TERMUX_PKG_DESCRIPTION="Simple game of interstellar trading"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="7.21"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/t/trader/trader_7.21.orig.tar.xz"
TERMUX_PKG_SHA256="541d1180dde04173c071d5c59eaf72a6572f8dfc8065e184eaf7d14bccd0257d"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i "s|requires <monetary.h> to exist in the C library|ignoring missing monetary.h|" configure
	sed -i "/requires <monetary.h>/,+1d" configure
	sed -i "s|#include <monetary.h>|/* monetary.h absent on Bionic */|" src/system.h
	sed -i "s|if (! is_posix_locale)|if (0)|; s|n = strfmon(.*);|n = 0;|" src/utils.c
}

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
	./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin" --disable-nls ac_cv_header_monetary_h=yes
}

termux_step_make() {
	unset TARGET_ARCH
	make -j4
}

termux_step_make_install() {
	set -e
	make install DESTDIR="${TERMUX_PKG_MASSAGEDIR}"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/trader" 2>/dev/null || true
	fi
}
