TERMUX_PKG_HOMEPAGE="https://github.com/fairy-stockfish/Fairy-Stockfish"
TERMUX_PKG_DESCRIPTION="Chess variant engine supporting UCI, XBoard, and USI"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="14.0.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/fairy-stockfish/Fairy-Stockfish.git"
TERMUX_PKG_GIT_BRANCH="fairy_sf_14_0_1_xq"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/-fexperimental-new-pass-manager//g' src/Makefile
}

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	SF_ARCH="general-64"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; SF_ARCH="armv8" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; SF_ARCH="armv7-neon" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; SF_ARCH="x86-64" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; SF_ARCH="general-32" ;;
	esac
	CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	TARGET_ARCH="" make -C src -j4 build \
	  ARCH="${SF_ARCH}" \
	  COMP=gcc \
	  CXX="${CXX}" \
	  EXTRACXXFLAGS="${CXXFLAGS}" \
	  EXTRALDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -static-libstdc++"
}

termux_step_make_install() {
	set -e
	install -Dm755 src/stockfish "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/fairy-stockfish"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/fairy-stockfish" 2>/dev/null || true
	fi
}
