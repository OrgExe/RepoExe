TERMUX_PKG_HOMEPAGE="https://www.newbreedsoftware.com/gemdropx/"
TERMUX_PKG_DESCRIPTION="Fast-paced falling-gem puzzle game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.9"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/g/gemdropx/gemdropx_0.9.orig.tar.gz"
TERMUX_PKG_SHA256="e50495d292a1d456c28044efbf07c16d8865f8d95e1caba86f4c5b2e3fb1d28f"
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
	"${CC_BIN}" -Wall -O2 -DSOUND -DJOYSTICK -DNOT_EMBEDDED \
	  -DDATA_PREFIX=\"${TERMUX_PREFIX}/share/gemdropx\" \
	  ${SDL_CFLAGS} ${CFLAGS:-} \
	  gemdropx.c -o gemdropx \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 gemdropx "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gemdropx"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/gemdropx"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/gemdropx/"
	chmod -R a+rX "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/gemdropx"
	install -Dm644 data/images/gemdropx-icon.xpm "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps/gemdropx.xpm"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gemdropx" 2>/dev/null || true
	fi
}
