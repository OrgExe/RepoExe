TERMUX_PKG_HOMEPAGE="http://www.koth.org/pmars/"
TERMUX_PKG_DESCRIPTION="Portable Memory Array Redcode Simulator (Core War)"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.9.5"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/games-team/pmars.git"
TERMUX_PKG_GIT_BRANCH="upstream/0.9.5"
TERMUX_PKG_DEPENDS="libx11"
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
	sed -i '/@strip/d' src/Makefile
	make -C src -j4 pmars \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -DEXT94 -DXWINGRAPHX -DPERMUTATE -DRWLIMIT -I${TERMUX_PREFIX}/include" \
	  LDFLAGS="${LDFLAGS}" \
	  LIB="-L${TERMUX_PREFIX}/lib -lX11"
}

termux_step_make_install() {
	set -e
	install -Dm755 src/pmars "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pmars"
	if [ -f doc/pmars.6 ]; then
	  install -Dm644 doc/pmars.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/pmars.6"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pmars" 2>/dev/null || true
	fi
}
