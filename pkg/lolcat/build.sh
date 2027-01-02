TERMUX_PKG_HOMEPAGE="https://github.com/jaseg/lolcat"
TERMUX_PKG_DESCRIPTION="Colorful rainbow output filter in C"
TERMUX_PKG_LICENSE="WTFPL"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.5"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="git+https://github.com/jaseg/lolcat.git"
TERMUX_PKG_GIT_BRANCH="v1.5"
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
	make -j4 CC="${CC}" CFLAGS="${CFLAGS} -std=c11 -Wall -Wextra -O3 -Wno-sign-compare ${LDFLAGS}"
}

termux_step_make_install() {
	install -Dm755 lolcat "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lolcat"
	install -Dm755 censor "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lolcat-censor"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lolcat" 2>/dev/null || true
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lolcat-censor" 2>/dev/null || true
	fi
}
