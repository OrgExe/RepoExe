TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/empire-lafe"
TERMUX_PKG_DESCRIPTION="Fast line-oriented client for the game Empire"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/e/empire-lafe/empire-lafe_1.1.orig.tar.gz"
TERMUX_PKG_SHA256="efb649294e4e4a37b91ebbc18fbe1a1d7ea2b84db1ad535db51be661aa309d1e"
TERMUX_PKG_DEPENDS="readline, ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/\blog\b/lafe_log/g' *.h *.c
	sed -i 's/FNONBLOCK/O_NONBLOCK/g; s/(Function \*)/(rl_hook_func_t *)/g' lafe.c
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
	${CC} ${CFLAGS} -O2 -fcommon -I. -I${TERMUX_PREFIX}/include -c lafe.c alias.c history.c parse.c var.c game.c
	${CC} ${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -o lafe lafe.o alias.o history.o parse.o var.o game.o -lreadline -lncursesw
}

termux_step_make_install() {
	set -e
	install -Dm755 lafe "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lafe"
	if [ -f lafe.6 ]; then
	  install -Dm644 lafe.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/lafe.6"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lafe" 2>/dev/null || true
	fi
}
