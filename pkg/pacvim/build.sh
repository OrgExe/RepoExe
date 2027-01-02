TERMUX_PKG_HOMEPAGE="https://github.com/jmoon018/PacVim"
TERMUX_PKG_DESCRIPTION="Learn Vim movement commands in a Pac-Man style terminal game"
TERMUX_PKG_LICENSE="GPL-3.0-only"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/jmoon018/PacVim.git"
TERMUX_PKG_GIT_BRANCH="v1.1.1"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/<cursesw.h>/<curses.h>/g' src/*.h src/*.cpp
	sed -i 's/$(CXX) -M/$(CXX) $(CFLAGS) -M/' Makefile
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
	CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	make -j4 \
	  CXX="${CXX}" \
	  PREFIX="${TERMUX_PREFIX}" \
	  CFLAGS="${CXXFLAGS} -std=c++11 -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw -DMAPS_LOCATION='\"${TERMUX_PREFIX}/share/pacvim-maps\"'" \
	  LFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -lncursesw -static-libstdc++"
}

termux_step_make_install() {
	set -e
	install -Dm755 pacvim "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pacvim"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pacvim-maps"
	cp -r maps/. "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pacvim-maps/"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pacvim" 2>/dev/null || true
	fi
}
