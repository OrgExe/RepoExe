TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/polyglot"
TERMUX_PKG_DESCRIPTION="Chess engine protocol adaptor and opening book tool"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.0.4+git20210322"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/p/polyglot/polyglot_2.0.4+git20210322.orig.tar.gz"
TERMUX_PKG_SHA256="c4fda7a139e5b0165d22c0d6365dd600448955667ca58090586c58588e6a4581"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i '/<sys\/timeb\.h>/d' util.h
	sed -i '/<wordexp\.h>/d; /wordexp_t p;/d; s/#if 0/#if 1/' pipex_posix.c
}

termux_step_configure() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	ARCH_SEL="${TARGET_ARCH:-aarch64}"
	unset TARGET_ARCH
	case "${ARCH_SEL}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CFLAGS="${CFLAGS} -O2"
	./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}"
}

termux_step_make() {
	make -j4
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/polyglot" 2>/dev/null || true
	fi
}
