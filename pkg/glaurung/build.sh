TERMUX_PKG_HOMEPAGE="https://salsa.debian.org/games-team/glaurung"
TERMUX_PKG_DESCRIPTION="Free UCI chess engine (predecessor to Stockfish)"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/games-team/glaurung.git"
TERMUX_PKG_GIT_BRANCH="upstream/2.2"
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
	CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	make -C src -j4 glaurung \
	  CXX="${CXX}" \
	  CXXFLAGS="${CXXFLAGS} -DNDEBUG -O3 -fno-exceptions -fomit-frame-pointer -fno-rtti -fstrict-aliasing" \
	  LDFLAGS="${LDFLAGS} -pthread"
}

termux_step_make_install() {
	set -e
	install -Dm755 src/glaurung "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/glaurung"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/glaurung" 2>/dev/null || true
	fi
}
