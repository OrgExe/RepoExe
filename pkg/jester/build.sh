TERMUX_PKG_HOMEPAGE="https://wiki.debian.org/Games/Jester"
TERMUX_PKG_DESCRIPTION="Board game similar to Othello for X11"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/games-team/jester.git"
TERMUX_PKG_GIT_BRANCH="upstream/1.0"
TERMUX_PKG_DEPENDS="libx11"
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
	make -j4 jester \
	  CC="${CC} ${CFLAGS} -Wall -O2 -I${TERMUX_PREFIX}/include" \
	  LIBDIR="${LDFLAGS} -L${TERMUX_PREFIX}/lib" \
	  LIBS="-lX11"
}

termux_step_make_install() {
	set -e
	install -Dm755 jester "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/jester"
	install -Dm644 jester.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/jester.6"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/jester" 2>/dev/null || true
	fi
}
