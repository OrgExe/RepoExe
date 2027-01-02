TERMUX_PKG_HOMEPAGE="https://lgames.sourceforge.io/Barrage/"
TERMUX_PKG_DESCRIPTION="Destructive shooting range arcade game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.8"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/barrage/barrage_1.0.8.orig.tar.gz"
TERMUX_PKG_SHA256="0a0ee556c0b033ce63e4e857bf1c60b1256fe84b84ea45d5a1b057e82ebcb84f"
TERMUX_PKG_DEPENDS="sdl, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CC_BIN="${NDK_BIN}/aarch64-linux-android24-clang" ;;
	  arm) CC_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
	  x86_64) CC_BIN="${NDK_BIN}/x86_64-linux-android24-clang" ;;
	  i686) CC_BIN="${NDK_BIN}/i686-linux-android24-clang" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_mixer")"
	"${CC_BIN}" -Wall -O2 -DAUDIO_ENABLED -DVERSION=\"1.0.8\" \
	  -DSRC_DIR=\"${TERMUX_PREFIX}/share/barrage\" \
	  -DCONFIGDIRNAME=\".\" \
	  -DHISCOREDIR=\"${TERMUX_PREFIX}/var/games\" \
	  -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/main.c src/particle.c src/shots.c src/units.c \
	  src/data.c src/chart.c src/bfield.c src/menu.c src/SFont.c \
	  -o barrage \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 barrage "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/barrage"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/barrage/gfx" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/barrage/sounds" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games"
	cp -R src/gfx/*.bmp "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/barrage/gfx/"
	cp -R src/sounds/*.wav "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/barrage/sounds/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/barrage"
	install -Dm644 src/empty.hscr "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/barrage.hscr"
	install -Dm644 barrage.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/barrage.desktop"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/barrage" 2>/dev/null || true
	fi
}
