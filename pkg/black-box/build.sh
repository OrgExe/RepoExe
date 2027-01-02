TERMUX_PKG_HOMEPAGE="https://www.linux-games.com/black-box/"
TERMUX_PKG_DESCRIPTION="Deduction puzzle game with lasers and hidden crystals"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.4.8"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/black-box/black-box_1.4.8.orig.tar.gz"
TERMUX_PKG_SHA256="9cf6a31a96e487c86973a4fe4603ed16709b6196de872d34f8df785c809b73bd"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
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
	"${CC_BIN}" -std=gnu89 -Wno-implicit-function-declaration -Wno-implicit-int -Wall -O2 -DVERSION=\"1.4.8\" \
	  -DDATADIR=\"${TERMUX_PREFIX}/share/black-box\" \
	  -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/SFont.c src/blackbox.c -o black-box \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 black-box "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/black-box"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/black-box"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/black-box/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/black-box"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/black-box" 2>/dev/null || true
	fi
}
