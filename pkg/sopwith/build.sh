TERMUX_PKG_HOMEPAGE="https://fragglet.github.io/sdl-sopwith/"
TERMUX_PKG_DESCRIPTION="Classic 2D side-scrolling biplane combat game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.9.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/fragglet/sdl-sopwith.git"
TERMUX_PKG_GIT_BRANCH="sdl-sopwith-2.9.0"
TERMUX_PKG_DEPENDS="sdl2"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64)
	    HOST_TRIPLE="aarch64-linux-android"
	    CC_BIN="${NDK_BIN}/aarch64-linux-android24-clang"
	    ;;
	  arm)
	    HOST_TRIPLE="armv7a-linux-androideabi"
	    CC_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang"
	    ;;
	  x86_64)
	    HOST_TRIPLE="x86_64-linux-android"
	    CC_BIN="${NDK_BIN}/x86_64-linux-android24-clang"
	    ;;
	  i686)
	    HOST_TRIPLE="i686-linux-android"
	    CC_BIN="${NDK_BIN}/i686-linux-android24-clang"
	    ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	autoreconf -fi
	CC="${CC_BIN}" \
	AR="${NDK_BIN}/llvm-ar" \
	RANLIB="${NDK_BIN}/llvm-ranlib" \
	STRIP="${NDK_BIN}/llvm-strip" \
	CFLAGS="-O2 ${CFLAGS:-}" \
	LDFLAGS="-L${TERMUX_PREFIX}/lib ${LDFLAGS:-}" \
	PKG_CONFIG_LIBDIR="${TERMUX_PREFIX}/lib/pkgconfig" \
	./configure \
	  --host="${HOST_TRIPLE}" \
	  --prefix="${TERMUX_PREFIX}" \
	  --with-hiscores-path=""
}

termux_step_make() {
	make -j4
}

termux_step_make_install() {
	make install DESTDIR="${TERMUX_PKG_MASSAGEDIR}" || exit $?
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/sopwith" 2>/dev/null || true
	fi
}
