TERMUX_PKG_HOMEPAGE="https://lgames.sourceforge.io/LTris/"
TERMUX_PKG_DESCRIPTION="Classic Tetris clone with themes and multiplayer"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.0.4"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/l/ltris/ltris_2.0.4.orig.tar.gz"
TERMUX_PKG_SHA256="482150495f9d87bb139d5af1abec7030383c37fdb3e75a45e9bad67ead798eda"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer, sdl2-ttf"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CC_BIN="${NDK_BIN}/aarch64-linux-android24-clang"; CXX_BIN="${NDK_BIN}/aarch64-linux-android24-clang++" ;;
	  arm) CC_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang"; CXX_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
	  x86_64) CC_BIN="${NDK_BIN}/x86_64-linux-android24-clang"; CXX_BIN="${NDK_BIN}/x86_64-linux-android24-clang++" ;;
	  i686) CC_BIN="${NDK_BIN}/i686-linux-android24-clang"; CXX_BIN="${NDK_BIN}/i686-linux-android24-clang++" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	cat <<'EOF' > config.h
#define HAVE_INTTYPES_H 1
#define HAVE_LIBM 1
#define HAVE_LIBSDL2 1
#define HAVE_LIBSDL2_IMAGE 1
#define HAVE_LIBSDL2_MIXER 1
#define HAVE_LIBSDL2_TTF 1
#define HAVE_MALLOC 1
#define HAVE_MEMSET 1
#define HAVE_REALLOC 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRCHR 1
#define HAVE_STRDUP 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_STRRCHR 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "ltris2"
#define PACKAGE_NAME "ltris2"
#define PACKAGE_STRING "ltris2 2.0.4"
#define PACKAGE_VERSION "2.0.4"
#define STDC_HEADERS 1
#define VERSION "2.0.4"
EOF
	PKG_CFLAGS="$(pkg-config --cflags sdl2 SDL2_image SDL2_mixer SDL2_ttf)"
	PKG_LIBS="$(pkg-config --libs sdl2 SDL2_image SDL2_mixer SDL2_ttf)"
	COMMON_DEFS="-DHAVE_CONFIG_H -DSRC_DIR=\"${TERMUX_PREFIX}/share/ltris2\" -DDATADIR=\"${TERMUX_PREFIX}/share/ltris2\" -DCONFIG_DIR_NAME=\".ltris2\" -DCONFIGDIR=\".ltris2\" -DHI_DIR=\"${TERMUX_PREFIX}/var/games\" -DHISCOREDIR=\"${TERMUX_PREFIX}/var/games\" -DLOCALEDIR=\"${TERMUX_PREFIX}/share/locale\""
	LIBGAME_OBJS=""
	for f in libgame/*.c; do
	  obj="${f%.c}.o"
	  "${CC_BIN}" -O2 -Wno-implicit-function-declaration -Wno-int-conversion -Wno-format \
	    ${COMMON_DEFS} -I. -Ilibgame ${PKG_CFLAGS} ${CFLAGS:-} -c "${f}" -o "${obj}"
	  LIBGAME_OBJS="${LIBGAME_OBJS} ${obj}"
	done
	"${CXX_BIN}" -O2 \
	  ${COMMON_DEFS} -I. -Ilibgame -Isrc ${PKG_CFLAGS} ${CXXFLAGS:-} \
	  src/*.cpp ${LIBGAME_OBJS} \
	  -o ltris2 \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${PKG_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 ltris2 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/ltris2"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/ltris2/themes" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games"
	install -m644 src/figures "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/ltris2/figures"
	cp -R src/themes/Standard "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/ltris2/themes/"
	find "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/ltris2" -name 'Makefile*' -delete
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/ltris2"
	install -Dm644 src/empty.hscr "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/ltris2.hscr"
	install -Dm644 ltris2.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/ltris2.desktop"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/ltris2" 2>/dev/null || true
	fi
}
