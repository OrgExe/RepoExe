TERMUX_PKG_HOMEPAGE="https://biloba.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Turn-based abstract strategy board game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.9.3"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/biloba/biloba_0.9.3.orig.tar.gz"
TERMUX_PKG_SHA256="a088d91bf1df8e2df643da95b5b55494dca82e5e64f28b2ffa9308bd47e12c61"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	set -e
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CC_BIN="${NDK_BIN}/aarch64-linux-android24-clang" ;;
	  arm) CC_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
	  x86_64) CC_BIN="${NDK_BIN}/x86_64-linux-android24-clang" ;;
	  i686) CC_BIN="${NDK_BIN}/i686-linux-android24-clang" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \
	  -DVERSION=\"0.9.3\" \
	  -DMYDATADIR=\"${TERMUX_PREFIX}/share/biloba\" \
	  -I. -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/board.c src/main.c src/utils.c src/tile.c src/pawn.c src/logic.c \
	  src/player.c src/arrow.c src/local_input.c src/options.c src/font.c \
	  src/net.c src/netops.c src/llist.c src/game.c src/computer.c src/help.c \
	  src/msg.c src/sound.c src/server.c src/widget.c src/replay.c \
	  -o biloba \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \
	  -DVERSION=\"0.9.3\" \
	  -DMYDATADIR=\"${TERMUX_PREFIX}/share/biloba\" \
	  -I. -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/netops.c src/server-main.c src/server.c src/llist.c src/replay.c src/game.c \
	  -o biloba-server \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 biloba "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/biloba"
	install -Dm755 biloba-server "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/biloba-server"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/biloba"
	for d in common en es fr snd; do
	  if [ -d "res/${d}" ]; then
	    cp -R "res/${d}" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/biloba/"
	  fi
	done
	find "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/biloba" -name 'Makefile*' -delete
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/biloba"
	install -Dm644 biloba_icon.png "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps/biloba.png"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/biloba" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/biloba-server" 2>/dev/null || true
	fi
}
