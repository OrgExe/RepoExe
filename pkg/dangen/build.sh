TERMUX_PKG_HOMEPAGE="https://www.interq.or.jp/libra/oohara/dangen/"
TERMUX_PKG_DESCRIPTION="Shoot-em-up game with intense bullet patterns"
TERMUX_PKG_LICENSE="Artistic-2.0"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.5"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/d/dangen/dangen_0.5.orig.tar.gz"
TERMUX_PKG_SHA256="f27d3b1908c7126a19e3275dd78b8d983793c70a6e3ec61a191ab9e11bb2118c"
TERMUX_PKG_DEPENDS="sdl, sdl-image"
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
#define HAVE_LIBM 1
#define HAVE_LIMITS_H 1
#define HAVE_MALLOC 1
#define HAVE_MEMORY_H 1
#define HAVE_MEMSET 1
#define HAVE_REALLOC 1
#define HAVE_SQRT 1
#define HAVE_STDDEF_H 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRDUP 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_STRTOL 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "dangen"
#define PACKAGE_NAME "dangen"
#define PACKAGE_VERSION "0.5"
#define STDC_HEADERS 1
#define VERSION "0.5"
EOF
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image")"
	"${CC_BIN}" -std=gnu89 -O2 -Wno-implicit-function-declaration \
	  -DHAVE_CONFIG_H \
	  -DDATADIR=\"${TERMUX_PREFIX}/share\" \
	  -DLOCALSTATEDIR=\"${TERMUX_PREFIX}/var\" \
	  -I. -Ilibtenm -Irecord -Ispqr ${SDL_CFLAGS} ${CFLAGS:-} \
	  *.c libtenm/*.c record/*.c spqr/*.c \
	  -o dangen \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 dangen "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/dangen"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/dangen/image"
	install -Dm644 spqr/image/font.png "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/dangen/image/font.png"
	install -Dm644 dangen.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/dangen.6"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/dangen" 2>/dev/null || true
	fi
}
