TERMUX_PKG_HOMEPAGE="https://github.com/DusteDdk/Wizznic"
TERMUX_PKG_DESCRIPTION="Brick-matching arcade puzzle game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/DusteDdk/Wizznic.git"
TERMUX_PKG_GIT_BRANCH="1.1"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CC_BIN="${NDK_BIN}/aarch64-linux-android24-clang" ;;
	  arm) CC_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
	  x86_64) CC_BIN="${NDK_BIN}/x86_64-linux-android24-clang" ;;
	  i686) CC_BIN="${NDK_BIN}/i686-linux-android24-clang" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	make -f Makefile.linux -j4 \
	  CC="${CC_BIN}" \
	  LD="${CC_BIN}" \
	  STRIP="${NDK_BIN}/llvm-strip" \
	  WITH_OPENGL=false \
	  DATADIR="${TERMUX_PREFIX}/share/games/wizznic/" \
	  BINDIR="${TERMUX_PREFIX}/bin/" \
	  MANDIR="${TERMUX_PREFIX}/share/man/" \
	  INCS="-I. -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL" \
	  CFLAGS="-Wall -std=c99 -O3 -Wno-error ${CFLAGS:-}" \
	  LDFLAGS="-L${TERMUX_PREFIX}/lib ${LDFLAGS:-}"
}

termux_step_make_install() {
	make -f Makefile.linux install \
	  DESTDIR="${TERMUX_PKG_MASSAGEDIR}" \
	  DATADIR="${TERMUX_PREFIX}/share/games/wizznic/" \
	  BINDIR="${TERMUX_PREFIX}/bin/" \
	  MANDIR="${TERMUX_PREFIX}/share/man/"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/wizznic" 2>/dev/null || true
	fi
}
