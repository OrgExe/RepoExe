TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/tetrinet"
TERMUX_PKG_DESCRIPTION="Textmode client for TetriNET multiplayer Tetris"
TERMUX_PKG_LICENSE="public-domain"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.11+git20080905.a98fcc1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/t/tetrinet/tetrinet_0.11+git20080905.a98fcc1.orig.tar.xz"
TERMUX_PKG_SHA256="d6dda6e4ccf0a293aea952d25d2487145879215fc9f1fdaeaa4cb72029de957a"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i "s|-lncurses|${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lncursesw|g" Makefile
}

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
	make -j4 tetrinet \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -Wall -fno-builtin-log -fcommon -DHAVE_IPV6 -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw" \
	  LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lncursesw"
}

termux_step_make_install() {
	set -e
	install -Dm755 tetrinet "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tetrinet"
	if [ -f tetrinet.6 ]; then
	  install -Dm644 tetrinet.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/tetrinet.6"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tetrinet" 2>/dev/null || true
	fi
}
