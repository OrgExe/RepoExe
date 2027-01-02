TERMUX_PKG_HOMEPAGE="https://www.newbreedsoftware.com/vectoroids/"
TERMUX_PKG_DESCRIPTION="Vector-based rock-shooting arcade game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1.2"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/v/vectoroids/vectoroids_1.1.2.orig.tar.xz"
TERMUX_PKG_SHA256="1698bab62ed8c532cebf23fb6b46461a1bcb7945e43ee425c93fb6c5a788896e"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer"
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
	SDL_CFLAGS="$(pkg-config --cflags sdl2 SDL2_image SDL2_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL2 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl2 SDL2_image SDL2_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL2 -lSDL2_image -lSDL2_mixer")"
	"${CC_BIN}" -Wall -std=c99 -O2 -D__SOUND -DJOY_YES -DLINUX \
	  -DDATA_PREFIX=\"${TERMUX_PREFIX}/share/vectoroids/\" \
	  ${SDL_CFLAGS} ${CFLAGS:-} \
	  vectoroids.c -o vectoroids \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 vectoroids "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/vectoroids"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/vectoroids"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/vectoroids/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/vectoroids"
	install -Dm644 vectoroids.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/vectoroids.6"
	install -Dm644 data/images/icon.png "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps/vectoroids.png"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/vectoroids" 2>/dev/null || true
	fi
}
