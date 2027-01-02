TERMUX_PKG_HOMEPAGE="https://komi.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Single player arcade game with Komi the Space Frog"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.04"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/k/komi/komi_1.04.orig.tar.gz"
TERMUX_PKG_SHA256="9a6852b44197e04832861b684390971c5a85c0405edc0a555fe6fdd9a5325721"
TERMUX_PKG_DEPENDS="sdl, sdl-mixer"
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
	make -j"${NPROC:-2}" TARGET_ARCH="" CC="${CC}" CFLAGS="-O2 -std=c99 -Wno-implicit-function-declaration -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT -DDATAPATH=\\\"${TERMUX_PREFIX}/share/games/komidata/\\\"" SDL_LIB="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lSDL_mixer -lSDL -lm"
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/komidata" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	install -m 755 komi "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/komi"
	cp -R komidata/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/komidata/"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/komi.desktop"
[Desktop Entry]
Type=Application
Name=Komi
Comment=Arcade game with Komi the Space Frog
Exec=komi
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/komi" 2>/dev/null || true
	fi
}
