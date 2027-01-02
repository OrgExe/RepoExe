TERMUX_PKG_HOMEPAGE="https://github.com/mendelmunkis/wordplay"
TERMUX_PKG_DESCRIPTION="Anagram generator"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="9.0.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/mendelmunkis/wordplay.git"
TERMUX_PKG_GIT_BRANCH="9.0.1"
TERMUX_PKG_DEPENDS="libicu"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	set -e
	sed -i "s|\"words721.txt\"|\"${TERMUX_PREFIX}/share/wordplay/words721.txt\"|g" wordplay.c
	grep -q "${TERMUX_PREFIX}/share/wordplay/words721.txt" wordplay.c
}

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
	make -f makefile -j4 wordplay \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -I${TERMUX_PREFIX}/include" \
	  LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib"
}

termux_step_make_install() {
	set -e
	install -Dm755 wordplay "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/wordplay"
	if [ -f words721.txt ]; then
	  install -Dm644 words721.txt "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/wordplay/words721.txt"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/wordplay" 2>/dev/null || true
	fi
}
