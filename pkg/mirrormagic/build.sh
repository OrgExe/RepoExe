TERMUX_PKG_HOMEPAGE="https://www.artsoft.org/mirrormagic/"
TERMUX_PKG_DESCRIPTION="Shoot around obstacles to collect energy using your beam"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="3.3.1+dfsg1"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/m/mirrormagic/mirrormagic_3.3.1+dfsg1.orig.tar.xz"
TERMUX_PKG_SHA256="56cbc7887ef2c28c3c86ad37631566b14cd18cf571f956c9336f8dbec85b5ff8"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer, sdl2-net, zlib"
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
	cat <<EOF > "${TMPDIR:-/tmp}/sdl2-config-wrap"
#!/bin/sh
exec /bin/sh "${TERMUX_PREFIX}/bin/sdl2-config" "\$@"
EOF
	chmod +x "${TMPDIR:-/tmp}/sdl2-config-wrap"
	sed -i "s|sdl2-config|${TMPDIR:-/tmp}/sdl2-config-wrap|g" src/Makefile* 2>/dev/null || true
	sed -i 's|defined(__ANDROID__)|0|g' src/libgame/platform.h 2>/dev/null || true
	sed -i 's|defined(PLATFORM_ANDROID)|0|g' src/libgame/setup.c 2>/dev/null || true
	make -j1 TARGET_ARCH="" TARGET=sdl2 PROGBASE=mirrormagic CC="${CC}" AR="${NDK_BIN}/llvm-ar" RANLIB="${NDK_BIN}/llvm-ranlib" EXTRA_CFLAGS="-O2 -fcommon -Wno-implicit-function-declaration -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL2" EXTRA_LDFLAGS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib" RO_GAME_DIR="${TERMUX_PREFIX}/share/games/mirrormagic" RW_GAME_DIR="~/.mirrormagic" all
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/mirrormagic" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	install -m 755 mirrormagic "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mirrormagic.bin"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mirrormagic"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
cd "${APP_PREFIX}/share/games/mirrormagic" && exec "${APP_PREFIX}/bin/mirrormagic.bin" -b "${APP_PREFIX}/share/games/mirrormagic" "$@"
EOF
	chmod 755 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mirrormagic"
	for d in graphics levels music sounds; do
	  if [ -d "$d" ]; then cp -R "$d" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/mirrormagic/"; fi
	done
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/mirrormagic.desktop"
[Desktop Entry]
Type=Application
Name=Mirror Magic
Comment=Shoot around obstacles using your beam
Exec=mirrormagic
Categories=Game;LogicGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mirrormagic.bin" 2>/dev/null || true
	fi
}
