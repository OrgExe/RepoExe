TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/moon-lander"
TERMUX_PKG_DESCRIPTION="2D lunar landing physics arcade game"
TERMUX_PKG_LICENSE="BSD-2-Clause"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/m/moon-lander/moon-lander_1.0.orig.tar.gz"
TERMUX_PKG_SHA256="76388460d9379b56e9fb33128cd675da260aacd3a3d8304f39adf8f4b501c6ab"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i "s|#define DATAPATH \"\"|#define DATAPATH \"${TERMUX_PREFIX}/share/moon-lander/\"|" moon_lander.c
}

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
	"${CC_BIN}" -Wall -O2 ${SDL_CFLAGS} ${CFLAGS:-} \
	  moon_lander.c game_lib.c DT_drawtext.c -o moon-lander.bin \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 moon-lander.bin "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/moon-lander"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/moon-lander"
	cp -R images fonts sounds "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/moon-lander/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/moon-lander"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/moon-lander" 2>/dev/null || true
	fi
}
