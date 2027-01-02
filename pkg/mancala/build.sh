TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/mancala"
TERMUX_PKG_DESCRIPTION="Implementation of the simple board game called Mancala"
TERMUX_PKG_LICENSE="Artistic-1.0"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.3"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/m/mancala/mancala_1.0.3.orig.tar.gz"
TERMUX_PKG_SHA256="ca9fcacb687caea88a16d8ed0eacbbcc96235d591764c3ed92e9843a5f64eee8"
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
	make -j4 mancala \
	  CC="${CC}" \
	  CCOPT="${CFLAGS} -O2 -Wall -I. -DVERSION=\"1.0.3\"" \
	  LDOPT="${LDFLAGS}"
}

termux_step_make_install() {
	install -Dm755 mancala "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mancala"
	install -Dm644 mancala.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/mancala.6"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mancala" 2>/dev/null || true
	fi
}
