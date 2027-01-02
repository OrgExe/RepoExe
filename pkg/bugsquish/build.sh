TERMUX_PKG_HOMEPAGE="https://www.newbreedsoftware.com/bugsquish/"
TERMUX_PKG_DESCRIPTION="Bug-swatting arcade action game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.0.6"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/bugsquish/bugsquish_0.0.6.orig.tar.gz"
TERMUX_PKG_SHA256="1ad1e216a8e354ddb5d46469bdadb57271461b039f16642df368fa04bcc80f2b"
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
	"${CC_BIN}" -Wall -O2 -D__SOUND -DLINUX \
	  -DDATA_PREFIX=\"${TERMUX_PREFIX}/share/bugsquish/\" \
	  ${SDL_CFLAGS} ${CFLAGS:-} \
	  bugsquish.c -o bugsquish \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 bugsquish "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bugsquish"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/bugsquish"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/bugsquish/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/bugsquish"
	install -Dm644 data/images/icon.png "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps/bugsquish.png"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bugsquish" 2>/dev/null || true
	fi
}
