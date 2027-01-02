TERMUX_PKG_HOMEPAGE="https://salsa.debian.org/games-team/bombardier"
TERMUX_PKG_DESCRIPTION="GNU Bombing utility for the terminal"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.8.8"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/games-team/bombardier.git"
TERMUX_PKG_GIT_BRANCH="debian/0.8.8"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	set -e
	sed -i "s|/var/games/bombardier/bdscore|${TERMUX_PREFIX}/var/games/bombardier/bdscore|g" hof.c
	grep -q "${TERMUX_PREFIX}/var/games/bombardier/bdscore" hof.c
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
	make -j4 bombardier \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -Wall -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw" \
	  LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib" \
	  LIBS="-lncursesw"
}

termux_step_make_install() {
	set -e
	install -Dm755 bombardier "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bombardier"
	install -Dm644 bombardier.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/bombardier.6"
	install -Dm644 bdscore "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/bombardier/bdscore"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bombardier" 2>/dev/null || true
	fi
}
