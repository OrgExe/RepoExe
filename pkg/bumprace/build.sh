TERMUX_PKG_HOMEPAGE="https://www.linux-games.com/bumprace/"
TERMUX_PKG_DESCRIPTION="Two-player space-racer obstacle arcade game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.5.8"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/bumprace/bumprace_1.5.8.orig.tar.gz"
TERMUX_PKG_SHA256="f08b66b4228734ff5bb3e0c49688aa064b4b7e0ac097e99b4af06621aff25641"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, zlib, libjpeg-turbo"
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
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
	"${CC_BIN}" -Wall -O2 -DSOUND -DVERSION=\"1.5.8\" \
	  -DDATADIR=\"${TERMUX_PREFIX}/share/bumprace\" \
	  -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/bumprace.c src/gfx.c src/particles.c src/menu.c src/options.c src/font.c \
	  -o bumprace \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lz -ljpeg -lm
}

termux_step_make_install() {
	install -Dm755 bumprace "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bumprace"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/bumprace"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/bumprace/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/bumprace"
	install -Dm644 bumprace.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/bumprace.6"
	install -Dm644 macosx/icon.png "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps/bumprace.png"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bumprace" 2>/dev/null || true
	fi
}
