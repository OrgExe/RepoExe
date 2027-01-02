TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/sjeng"
TERMUX_PKG_DESCRIPTION="Chess program that plays standard chess and variants"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="11.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/s/sjeng/sjeng_11.2.orig.tar.gz"
TERMUX_PKG_SHA256="b4538d225bdcacd788df4be00f585d279e51ae899974be23baff44f385b151de"
TERMUX_PKG_DEPENDS="gdbm"
TERMUX_PKG_BUILD_IN_SRC=true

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
	export CPPFLAGS="-I${TERMUX_PREFIX}/include"
	export CFLAGS="${CFLAGS} -O2 -fcommon -std=gnu89 -Wno-error=implicit-int -Wno-error=implicit-function-declaration -I${TERMUX_PREFIX}/include"
	export LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	autoreconf -fi || true
	./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}"
}

termux_step_make() {
	make -j4
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/sjeng" 2>/dev/null || true
	fi
}
