TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/asciijump"
TERMUX_PKG_DESCRIPTION="Small and funny ASCII art ski jumping game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.2.beta"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/a/asciijump/asciijump_1.0.2.beta.orig.tar.gz"
TERMUX_PKG_SHA256="cce73c5c8cb12f5bb1e33051237784b85c25a6f6518098465d3de68bbff7e952"
TERMUX_PKG_DEPENDS="slang"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i '/ctags/d' Makefile.in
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
	export CFLAGS="${CFLAGS} -O2 -fcommon -Wno-implicit-function-declaration -I${TERMUX_PREFIX}/include"
	export LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin"
}

termux_step_make() {
	make -j4
}

termux_step_make_install() {
	set -e
	install -Dm755 asciijump "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/asciijump"
	if [ -f asciijump.6 ]; then
	  install -Dm644 asciijump.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/asciijump.6"
	fi
	if [ -d hills ]; then
	  install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/asciijump/hills"
	  cp -r hills/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/asciijump/hills/"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/asciijump" 2>/dev/null || true
	fi
}
