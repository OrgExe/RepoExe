TERMUX_PKG_HOMEPAGE="https://gav.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="GPL Arcade Volleyball"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.9.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/g/gav/gav_0.9.1.orig.tar.gz"
TERMUX_PKG_SHA256="b0c76ac988810360ec74dcbcf785143813f164acbfab0725e99d321c004e36ee"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, sdl-net"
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
	sed -i 's|sdl-config|/bin/sh ${TERMUX_PREFIX}/bin/sdl-config|g' CommonHeader Makefile* 2>/dev/null || true
	sed -i 's|strip gav|true|g' Makefile
	make -j"${NPROC:-2}" TARGET_ARCH="" CC="${CC}" CXX="${CXX}" LD="${NDK_BIN}/ld.lld" CXXFLAGS="-O2 -std=c++03 -Wno-c++11-narrowing -I. -I.. -Imenu -Iautoma -Inet -I../menu -I../automa -I../net -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL -DAUDIO -DDATADIR=\"${TERMUX_PREFIX}/share/games/gav/\"" LDFLAGS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lSDL_image -lSDL_mixer -lSDL_net -lSDL -lm"
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/gav" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	install -m 755 gav "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gav.bin"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gav"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
cd "${APP_PREFIX}/share/games/gav" && exec "${APP_PREFIX}/bin/gav.bin" "$@"
EOF
	chmod 755 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gav"
	if [ -d themes ]; then cp -R themes "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/gav/"; fi
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/gav.desktop"
[Desktop Entry]
Type=Application
Name=GAV
Comment=GPL Arcade Volleyball
Exec=gav
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gav.bin" 2>/dev/null || true
	fi
}
