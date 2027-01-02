TERMUX_PKG_HOMEPAGE="https://github.com/fossilet/4digits"
TERMUX_PKG_DESCRIPTION="Guess-the-number puzzle game"
TERMUX_PKG_LICENSE="GPL-2.0-only"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1.4"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/fossilet/4digits.git"
TERMUX_PKG_GIT_BRANCH="v1.1.4"
TERMUX_PKG_AUTO_UPDATE=true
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
	"${CC}" ${CFLAGS} -Wall -std=c99 -D_GNU_SOURCE 4digits-text.c -o 4digits ${LDFLAGS}
}

termux_step_make_install() {
	set -e
	install -Dm755 4digits "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/4digits"
	install -Dm644 4digits.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/4digits.6"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/4digits" 2>/dev/null || true
	fi
}
