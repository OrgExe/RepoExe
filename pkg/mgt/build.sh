TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/mgt"
TERMUX_PKG_DESCRIPTION="Game record display and editor for the game of Go"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.31"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/m/mgt/mgt_2.31.orig.tar.gz"
TERMUX_PKG_SHA256="3f45caa45b42dad61eed6a9b84d570fb8571af5a02c14f42b1eaae781997674c"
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
	${CC} ${CFLAGS} -O2 -DMGT_UNIX -fcommon -Wno-implicit-function-declaration -Wno-implicit-int -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw -o mgt ascii.c build.c comment.c doit.c edit.c help.c mgt.c parse.c play.c tree.c ${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lncursesw
}

termux_step_make_install() {
	set -e
	install -Dm755 mgt "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mgt"
	if [ -f mgt.6 ]; then
	  install -Dm644 mgt.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/mgt.6"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mgt" 2>/dev/null || true
	fi
}
