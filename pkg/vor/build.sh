TERMUX_PKG_HOMEPAGE="https://jasonwoof.org/vor"
TERMUX_PKG_DESCRIPTION="2D action game about dodging rocks in space"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.5.8"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/v/vor/vor_0.5.8.orig.tar.gz"
TERMUX_PKG_SHA256="9003089708327e1a3169b412e16725ccb669dd21465d49abec5aa4e6e4cce09a"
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
	cat <<'EOF' > config.h
#define HAVE_ATEXIT 1
#define HAVE_INTTYPES_H 1
#define HAVE_LIBSDL_IMAGE 1
#define HAVE_LIBSDL_MIXER 1
#define HAVE_MALLOC 1
#define HAVE_MEMORY_H 1
#define HAVE_MEMSET 1
#define HAVE_NANOSLEEP 1
#define HAVE_SQRT 1
#define HAVE_STDBOOL_H 1
#define HAVE_STDDEF_H 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRDUP 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_TIME_H 1
#define HAVE_UNISTD_H 1
#define HAVE__BOOL 1
#define PACKAGE "vor"
#define PACKAGE_NAME "VoR"
#define PACKAGE_STRING "VoR 0.5.8"
#define PACKAGE_TARNAME "vor"
#define PACKAGE_VERSION "0.5.8"
#define STDC_HEADERS 1
#define VERSION "0.5.8"
EOF
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \
	  -DHAVE_CONFIG_H \
	  -DDATA_PREFIX=\"${TERMUX_PREFIX}/share/vor\" \
	  -I. ${SDL_CFLAGS} ${CFLAGS:-} \
	  args.c autopilot.c dust.c file.c font.c main.c mt.c rocks.c score.c sound.c sprite.c \
	  -o vor \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 vor "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/vor"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/vor"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/vor/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/vor"
	install -Dm644 data/icon.png "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps/vor.png"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/vor" 2>/dev/null || true
	fi
}
