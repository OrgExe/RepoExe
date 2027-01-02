TERMUX_PKG_HOMEPAGE="https://github.com/abakh/nbsdgames"
TERMUX_PKG_DESCRIPTION="Collection of 20+ classic ncurses terminal games"
TERMUX_PKG_LICENSE="CC0-1.0"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="6.0.3"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/abakh/nbsdgames.git"
TERMUX_PKG_GIT_BRANCH="v6.0.3"
TERMUX_PKG_DEPENDS="ncurses"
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
	export CFLAGS="${CFLAGS} -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw"
	export LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib"
	make -C src -j4 \
	  CC="${CC}" \
	  GAMES_DIR="${TERMUX_PREFIX}/bin" \
	  SCORES_DIR="${TERMUX_PREFIX}/var/games" \
	  MAN_DIR="${TERMUX_PREFIX}/share/man/man6" \
	  nb
}

termux_step_make_install() {
	set -e
	make -C src \
	  DESTDIR="${TERMUX_PKG_MASSAGEDIR}" \
	  GAMES_DIR="${TERMUX_PREFIX}/bin" \
	  SCORES_DIR="${TERMUX_PREFIX}/var/games" \
	  MAN_DIR="${TERMUX_PREFIX}/share/man/man6" \
	  nbinstall nbmanpages
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/"* 2>/dev/null || true
	fi
}
