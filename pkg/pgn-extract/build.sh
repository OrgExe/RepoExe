TERMUX_PKG_HOMEPAGE="https://www.cs.kent.ac.uk/people/staff/djb/pgn-extract/"
TERMUX_PKG_DESCRIPTION="Portable Game Notation (PGN) extractor"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="19.04"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/vlegout/pgn-extract.git"
TERMUX_PKG_GIT_BRANCH="upstream/19.04"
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
	make -j4 pgn-extract \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -c -O3 -std=c99 -D__linux__" \
	  LDFLAGS="${LDFLAGS}"
}

termux_step_make_install() {
	set -e
	install -Dm755 pgn-extract "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pgn-extract"
	if [ -f eco.pgn ]; then
	  install -Dm644 eco.pgn "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pgn-extract/eco.pgn"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pgn-extract" 2>/dev/null || true
	fi
}
