TERMUX_PKG_HOMEPAGE="https://github.com/hannahshorse/hannah"
TERMUX_PKG_DESCRIPTION="Pacman-like game, child friendly"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.0.1+ds1"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/h/hannah/hannah_2.0.1+ds1.orig.tar.gz"
TERMUX_PKG_SHA256="6b7ab0f7563370036b011fafd2eda2ca2a3bd9d4a3a36ac3f3c49060f2050577"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer, sdl2-ttf, argp"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	autoreconf -fi || true
	for f in config.sub config.guess; do
	  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
	  if [ -n "$SRC" ]; then cp -f "$SRC" "./$f" && chmod +x "./$f"; fi
	done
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
	export CFLAGS="${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL2"
	export CXXFLAGS="${CXXFLAGS:-} -O2 -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL2"
	export LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -largp"
	export CONFIG_SHELL=/bin/bash
	BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
	bash ./configure --build="${BUILD_TRIPLE}" --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin" --datadir="${TERMUX_PREFIX}/share"
	find . -name Makefile -exec sed -i 's|-I/usr/include||g' {} +
}

termux_step_make() {
	make -j"${NPROC:-2}"
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install || exit $?
	if [ ! -f "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/hannah.desktop" ]; then
	  install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	  cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/hannah.desktop"
[Desktop Entry]
Type=Application
Name=Hannah's Horse
Comment=Pacman-like game, child friendly
Exec=hannah
Categories=Game;ArcadeGame;
EOF
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/hannah" 2>/dev/null || true
	fi
}
