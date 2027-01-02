TERMUX_PKG_HOMEPAGE="https://www.emma-soft.com/games/amoebax/index.html"
TERMUX_PKG_DESCRIPTION="Puyo Puyo-style puzzle game for up to two players"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.2.1+dfsg"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/a/amoebax/amoebax_0.2.1+dfsg.orig.tar.bz2"
TERMUX_PKG_SHA256="9e22d5bc14286338f4955a1143c81d3e2d61a7bb33a9b4fb8b7a6418728ed564"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	for f in config.sub config.guess; do
	  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
	  if [ -n "$SRC" ]; then cp -f "$SRC" "./$f" && chmod +x "./$f"; fi
	done
	sed -i "s|end = strrchr (path, '/');|end = const_cast<char *>(strrchr (path, '/'));|" src/binreloc.cxx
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
	export CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	export CPP="${CC} -E"
	export CXXCPP="${CXX} -E"
	export AR="${NDK_BIN}/llvm-ar"
	export RANLIB="${NDK_BIN}/llvm-ranlib"
	export CFLAGS="${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export CXXFLAGS="${CXXFLAGS:-} -O2 -std=c++14 -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	cat <<EOF > "${TMPDIR:-/tmp}/sdl-config-wrap"
#!/bin/sh
exec /bin/sh "${TERMUX_PREFIX}/bin/sdl-config" "\$@"
EOF
	chmod +x "${TMPDIR:-/tmp}/sdl-config-wrap"
	export SDL_CONFIG="${TMPDIR:-/tmp}/sdl-config-wrap"
	export CONFIG_SHELL=/bin/bash
	sed -i 's| data/dlls/Makefile||g; s|data/dlls/Makefile ||g; s|PATH="\$prefix/bin:\$prefix/usr/bin:\$PATH"|:|g; s|PATH="\$sdl_prefix/bin:\$PATH"|:|g' configure
	if [ -f data/Makefile.in ]; then sed -i 's| dlls||g; s|dlls ||g' data/Makefile.in; fi
	BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
	bash ./configure --build="${BUILD_TRIPLE}" --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin" --datadir="${TERMUX_PREFIX}/share" --disable-binreloc --with-sdl-prefix="${TERMUX_PREFIX}"
}

termux_step_make() {
	make -j"${NPROC:-2}"
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install || exit $?
	if [ ! -f "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/amoebax.desktop" ]; then
	  install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	  cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/amoebax.desktop"
[Desktop Entry]
Type=Application
Name=Amoebax
Comment=Puyo Puyo-style puzzle game
Exec=amoebax
Categories=Game;LogicGame;
EOF
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/amoebax" 2>/dev/null || true
	fi
}
