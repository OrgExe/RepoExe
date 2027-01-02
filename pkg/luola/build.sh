TERMUX_PKG_HOMEPAGE="https://www.luolamies.org/software/luola/"
TERMUX_PKG_DESCRIPTION="Multiplayer cavern-flying arcade game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.3.2"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/l/luola/luola_1.3.2.orig.tar.gz"
TERMUX_PKG_SHA256="3d0af35f379f9e058a0178f341100c1f9d28ced21d6c623a458661ca44cda337"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, sdl-ttf, zlib"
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
#define HAVE_DIRENT_H 1
#define HAVE_FCNTL_H 1
#define HAVE_INTTYPES_H 1
#define HAVE_LIBSDL_IMAGE 1
#define HAVE_LIBSDL_MIXER 1
#define HAVE_LIBSDL_TTF 1
#define HAVE_LIBZ 1
#define HAVE_MALLOC 1
#define HAVE_MEMORY_H 1
#define HAVE_MEMSET 1
#define HAVE_MKDIR 1
#define HAVE_REALLOC 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRCASECMP 1
#define HAVE_STRCHR 1
#define HAVE_STRDUP 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_STRRCHR 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_UNISTD_H 1
#define HAVE_VPRINTF 1
#define PACKAGE "luola"
#define PACKAGE_NAME "Luola"
#define PACKAGE_STRING "Luola 1.3.2"
#define PACKAGE_VERSION "1.3.2"
#define STDC_HEADERS 1
#define VERSION "1.3.2"
EOF
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer SDL_ttf 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer SDL_ttf 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer -lSDL_ttf")"
	"${CC_BIN}" -std=gnu89 -O2 -fcommon -Wno-implicit-function-declaration \
	  -DHAVE_CONFIG_H \
	  -DPACKAGE_DATA_DIR=\"${TERMUX_PREFIX}/share/luola\" \
	  -I. -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/*.c \
	  -o luola \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lz -lm
}

termux_step_make_install() {
	install -Dm755 luola "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/luola"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/luola/font" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/luola/levels"
	install -m644 data/gfx.ldat data/sfx.ldat "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/luola/"
	install -m644 data/font/font1.png data/font/font2.png data/font/fonts.cfg data/font/freesans.ttf "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/luola/font/"
	install -m644 data/levels/LEVELS "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/luola/levels/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/luola"
	install -Dm644 luola.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/luola.desktop"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/luola" 2>/dev/null || true
	fi
}
