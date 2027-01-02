TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/jzip"
TERMUX_PKG_DESCRIPTION="Text-mode interpreter for Z-Code adventure games"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="210r20001005d"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/j/jzip/jzip_210r20001005d.orig.tar.bz2"
TERMUX_PKG_SHA256="66cb903e6464cbc4d5eb105ece316c2afa2a9d8506d9eedda9222a4c1d4091ac"
TERMUX_PKG_DEPENDS="ncurses"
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
	make -f unixio.mak -j4 jzip \
	  CC="${CC}" \
	  CFLAGS="-O2 -DPOSIX -DHAVE_GETOPT -fcommon -Wno-implicit-function-declaration -include unistd.h -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw" \
	  LIBS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lncursesw"
}

termux_step_make_install() {
	set -e
	install -Dm755 jzip "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/jzip"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/jzip" 2>/dev/null || true
	fi
}
