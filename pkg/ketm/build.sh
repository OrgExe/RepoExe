TERMUX_PKG_HOMEPAGE="https://ketm.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Old school 2D-scrolling shooter"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.0.6"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/k/ketm/ketm_0.0.6.orig.tar.gz"
TERMUX_PKG_SHA256="74b825119d64a85bad5351bdaccb560a6cd847bb910313ecfe84d856848f7539"
TERMUX_PKG_DEPENDS="sdl"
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
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	sed -i 's|"data/|"'"${TERMUX_PREFIX}"'/share/games/ketm/data/|g' *.c *.h
	make -j"${NPROC:-2}" TARGET_ARCH="" CC="${CC}" CFLAGS="-O2 -fcommon -Wno-implicit-function-declaration -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL -D_REENTRANT -DDATADIR=\"${TERMUX_PREFIX}/share/games/ketm/\"" LDFLAGS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lSDL -lm"
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/ketm/data" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	install -m 755 ketm "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/ketm"
	cp -r data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/ketm/data/"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/ketm.desktop"
[Desktop Entry]
Type=Application
Name=KETM
Comment=Old school 2D-scrolling shooter
Exec=ketm
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/ketm" 2>/dev/null || true
	fi
}
