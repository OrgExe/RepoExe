TERMUX_PKG_HOMEPAGE="https://www.ferzkopp.net/wordpress/2016/01/02/sdl_gfx-sdl2_gfx/"
TERMUX_PKG_DESCRIPTION="Drawing and graphical effects library for SDL 1.2"
TERMUX_PKG_LICENSE="Zlib"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.0.25"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/s/sdlgfx/sdlgfx_2.0.25.orig.tar.gz"
TERMUX_PKG_SHA256="a5a11cc7246e7e30427300022c49b85892ded4484427090496e41faa53bd137e"
TERMUX_PKG_DEPENDS="sdl"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/-version-info [^ ]*/-avoid-version/g' Makefile.in
}

termux_step_configure() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export AR="${NDK_BIN}/llvm-ar"
	export RANLIB="${NDK_BIN}/llvm-ranlib"
	export CFLAGS="${CFLAGS:-} -O2 -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	export SDL_CONFIG="${TERMUX_PREFIX}/bin/sdl-config"
	export CONFIG_SHELL=/bin/bash
	bash ./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --disable-mmx --enable-shared --disable-static --with-sdl-prefix="${TERMUX_PREFIX}"
}

termux_step_make() {
	make -j"${NPROC:-2}"
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install
}
