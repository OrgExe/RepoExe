TERMUX_PKG_HOMEPAGE="https://packages.debian.org/sid/uci2wb"
TERMUX_PKG_DESCRIPTION="XBoard/WinBoard adapter for UCI/USI/UCCI chess engines"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="4.1+git200714"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/u/uci2wb/uci2wb_4.1+git200714.orig.tar.gz"
TERMUX_PKG_SHA256="38390b5f07e24c0897a59f4c8de0e6b59e849e036d7a71171a0410e79545c9ee"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	ARCH_SEL="${TARGET_ARCH:-aarch64}"
	unset TARGET_ARCH
	case "${ARCH_SEL}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	esac
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	sed -i '63s|^|// |' UCI2WB.c
	make -j4 uci2wb \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -Wall -Wno-parentheses" \
	  LDFLAGS="${LDFLAGS} -pthread"
}

termux_step_make_install() {
	set -e
	install -Dm755 uci2wb "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/uci2wb"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/uci2wb" 2>/dev/null || true
	fi
}
