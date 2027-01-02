TERMUX_PKG_HOMEPAGE="https://github.com/fargiolas/gnome-mastermind"
TERMUX_PKG_DESCRIPTION="GNOME Mastermind code-breaking board game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.4.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://github.com/fargiolas/gnome-mastermind/releases/download/v0.4.0/gnome-mastermind-0.4.0.tar.gz"
TERMUX_PKG_DEPENDS="gtk3"
TERMUX_PKG_BUILD_DEPENDS="desktop-file-utils, shared-mime-info"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	export SCCACHE_DISABLE=1
	sed -i '/^[[:space:]]*-D_XOPEN_SOURCE=600$/d' src/Makefile.in
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64)
	    HOST_TRIPLET="aarch64-linux-android"
	    CC="${NDK_BIN}/aarch64-linux-android24-clang"
	    ;;
	  arm)
	    HOST_TRIPLET="armv7a-linux-androideabi"
	    CC="${NDK_BIN}/armv7a-linux-androideabi24-clang"
	    ;;
	  x86_64)
	    HOST_TRIPLET="x86_64-linux-android"
	    CC="${NDK_BIN}/x86_64-linux-android24-clang"
	    ;;
	  i686)
	    HOST_TRIPLET="i686-linux-android"
	    CC="${NDK_BIN}/i686-linux-android24-clang"
	    ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export CC
	export AR="${NDK_BIN}/llvm-ar"
	export RANLIB="${NDK_BIN}/llvm-ranlib"
	mkdir -p "${TERMUX_PREFIX}/bin" "${TERMUX_PREFIX}/host-bin"
	HOST_GLIB_RES=""
	if command -v glib-compile-resources >/dev/null 2>&1; then
	  HOST_GLIB_RES="$(command -v glib-compile-resources)"
	  ln -sf "$HOST_GLIB_RES" "${TERMUX_PREFIX}/host-bin/glib-compile-resources"
	  ln -sf "$HOST_GLIB_RES" "${TERMUX_PREFIX}/bin/glib-compile-resources"
	fi
	export PATH="${TERMUX_PREFIX}/host-bin:${PATH}"
	export CFLAGS="-Wno-error ${CFLAGS:-}"
	./configure \
	  --host="${HOST_TRIPLET}" \
	  --prefix="${TERMUX_PREFIX}" \
	  --libdir="${TERMUX_PREFIX}/lib" \
	  --disable-schemas-compile \
	  GLIB_COMPILE_RESOURCES="${HOST_GLIB_RES}"
}

termux_step_make() {
	make -j4
}

termux_step_make_install() {
	make install DESTDIR="${TERMUX_PKG_MASSAGEDIR}" || exit $?
	rm -rf "${TERMUX_PREFIX}/host-bin"
	rm -f "${TERMUX_PREFIX}/bin/glib-compile-resources" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/glib-compile-resources"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnome-mastermind" 2>/dev/null || true
	fi
}
