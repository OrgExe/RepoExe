TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/petris"
TERMUX_PKG_DESCRIPTION="Peter's Tetris — fast ncurses Tetris clone"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/p/petris/petris_1.0.1.orig.tar.gz"
TERMUX_PKG_SHA256="33f6f0e929262314e0ab1ed81f0ad85224285398238eadcada0d5d9faa8d4dde"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i "s|/var/local/petris/highscores|${TERMUX_PREFIX}/var/games/petris.scores|" config.h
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
	"${CC}" ${CFLAGS} -Wall -I"${TERMUX_PREFIX}/include" -I"${TERMUX_PREFIX}/include/ncursesw" \
	  main.c game.c highscore.c \
	  ${LDFLAGS} -L"${TERMUX_PREFIX}/lib" -Wl,-rpath="${TERMUX_PREFIX}/lib" -lncursesw \
	  -o petris
}

termux_step_make_install() {
	install -Dm755 petris "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/petris"
	install -Dm644 petris.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/petris.6"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/petris" 2>/dev/null || true
	fi
}
