TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/geki3"
TERMUX_PKG_DESCRIPTION="R-Type-like horizontal shoot-em-up game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.3"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/g/geki3/geki3_1.0.3.orig.tar.gz"
TERMUX_PKG_SHA256="5308488d3c31731c75d671d9a6b61ebcfc7e97c651a76f0ef869c8aa3a3865f8"
TERMUX_PKG_DEPENDS="kxl, libx11, pulseaudio"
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
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	sed -i 's|\bint ScoreRanking\b|void ScoreRanking|g' src/*.c src/*.h
	CFLAGS="${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -Wno-int-conversion -I${TERMUX_PREFIX}/include -DDATA_PATH=\"${TERMUX_PREFIX}/share/games/geki3\" -DBMP_PATH=\"${TERMUX_PREFIX}/share/games/geki3/bmp\" -DWAV_PATH=\"${TERMUX_PREFIX}/share/games/geki3/wav\" -DTITLE=\"Geki3\""
	LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	"${CC}" ${CFLAGS} ${LDFLAGS} -o src/geki3 src/boss.c src/misc.c src/game.c src/main.c src/opening.c src/load.c src/my.c src/ranking.c src/your.c -lKXL -lX11 -lm
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/geki3/bmp" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/geki3/wav" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	install -m 755 src/geki3 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/geki3"
	cp -f data/*.dat "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/geki3/"
	cp -f bmp/*.bmp "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/geki3/bmp/"
	cp -f wav/*.wav "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/geki3/wav/"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/geki3.desktop"
[Desktop Entry]
Type=Application
Name=Geki3
Comment=Horizontal scrolling shoot-em-up game
Exec=geki3
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/geki3" 2>/dev/null || true
	fi
}
