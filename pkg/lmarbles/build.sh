TERMUX_PKG_HOMEPAGE="https://lgames.sourceforge.io/LMarbles/"
TERMUX_PKG_DESCRIPTION="Atomix-like marble puzzle game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1.2"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/l/lmarbles/lmarbles_1.1.2.orig.tar.gz"
TERMUX_PKG_SHA256="294902c1be2facd2805b8531eae00f2cba89216ed995e8432741ee3986103f36"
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
	cat <<'EOF' > config.h
#define HAVE_INTTYPES_H 1
#define HAVE_LIBM 1
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_MIXER 1
#define HAVE_STDINT_H 1
#define HAVE_STDIO_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "lmarbles"
#define PACKAGE_NAME "lmarbles"
#define PACKAGE_STRING "lmarbles 1.1.2"
#define PACKAGE_VERSION "1.1.2"
#define SOUND 1
#define STDC_HEADERS 1
#define VERSION "1.1.2"
EOF
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_mixer")"
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \
	  -DHAVE_CONFIG_H \
	  -DSRC_DIR=\"${TERMUX_PREFIX}/share/lmarbles\" \
	  -DCONFIGDIR=\".lmarbles\" \
	  -DPRF_DIR=\"${TERMUX_PREFIX}/var/games\" \
	  -DLOCALEDIR=\"${TERMUX_PREFIX}/share/locale\" \
	  -I. -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/*.c \
	  -o lmarbles \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 lmarbles "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lmarbles"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/lmarbles" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games"
	for d in gfx levels manual sounds; do
	  if [ -d "src/${d}" ]; then
	    cp -R "src/${d}" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/lmarbles/"
	  fi
	done
	find "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/lmarbles" -name 'Makefile*' -delete
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/lmarbles"
	install -Dm644 lmarbles.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/lmarbles.6"
	install -Dm644 lmarbles.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/lmarbles.desktop"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lmarbles" 2>/dev/null || true
	fi
}
