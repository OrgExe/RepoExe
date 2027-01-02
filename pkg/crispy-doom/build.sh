TERMUX_PKG_HOMEPAGE="https://github.com/fabiangreffrath/crispy-doom"
TERMUX_PKG_DESCRIPTION="Limit-removing enhanced-resolution Doom source port"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="7.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/fabiangreffrath/crispy-doom.git"
TERMUX_PKG_GIT_BRANCH="crispy-doom-7.2"
TERMUX_PKG_DEPENDS="sdl2, sdl2-mixer, sdl2-net, libpng, libsamplerate, fluidsynth, zlib"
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
	  --prefix="${TERMUX_PREFIX}"
}

termux_step_make() {
	make -j4
}

termux_step_make_install() {
	make install DESTDIR="${TERMUX_PKG_MASSAGEDIR}" || exit $?
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  for bin in crispy-doom crispy-doom-setup crispy-heretic crispy-heretic-setup crispy-hexen crispy-hexen-setup crispy-strife crispy-strife-setup crispy-server; do
	    termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/${bin}" 2>/dev/null || true
	  done
	fi
}
