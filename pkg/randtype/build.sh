TERMUX_PKG_HOMEPAGE="https://bjk.sourceforge.net/randtype/"
TERMUX_PKG_DESCRIPTION="Semi-random text-outputter that mimics human typing"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.13"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/r/randtype/randtype_1.13.orig.tar.gz"
TERMUX_PKG_SHA256="8a5a3757c6b4b1716d1566008df9c6a33cc439a194ad77c1e6d9f34ef00aa953"
TERMUX_PKG_DEPENDS="zlib"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	esac
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	make -j4 randtype \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -Wall -O2 -I${TERMUX_PREFIX}/include" \
	  LIBS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -lz"
}

termux_step_make_install() {
	set -e
	install -Dm755 randtype "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/randtype"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/randtype" 2>/dev/null || true
	fi
}
