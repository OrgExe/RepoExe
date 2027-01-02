TERMUX_PKG_HOMEPAGE="http://lgames.sourceforge.net/index.php?project=LBreakout2"
TERMUX_PKG_DESCRIPTION="Ball-and-paddle arcade game with levels and themes"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.6.5"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/l/lbreakout2/lbreakout2_2.6.5.orig.tar.gz"
TERMUX_PKG_SHA256="9104d6175553da3442dc6a5fc407a669e2f5aff3eedc5d30409eb003b7a78d6f"
TERMUX_PKG_DEPENDS="libpng, sdl, sdl-mixer, zlib"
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
	cat <<EOF > config.h
#define PACKAGE "lbreakout2"
#define VERSION "2.6.5"
#define AUDIO_ENABLED 1
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_MIXER 1
#define HAVE_LIBPNG 1
#define HAVE_LIBZ 1
#define HAVE_LIBM 1
#define STDC_HEADERS 1
#define HAVE_UNISTD_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRING_H 1
#define SRC_DIR "${TERMUX_PREFIX}/share/lbreakout2"
#define HI_DIR "${TERMUX_PREFIX}/var/games/lbreakout2"
#define LOCALEDIR "${TERMUX_PREFIX}/share/locale"
#define DOC_DIR "${TERMUX_PREFIX}/share/doc/lbreakout2"
EOF
	PKG_CFLAGS="$(pkg-config --cflags sdl SDL_mixer libpng zlib 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	PKG_LIBS="$(pkg-config --libs sdl SDL_mixer libpng zlib 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_mixer -lpng -lz")"
	cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
int setresuid(uid_t r, uid_t e, uid_t s) { (void)r; (void)e; (void)s; return 0; }
int setresgid(gid_t r, gid_t e, gid_t s) { (void)r; (void)e; (void)s; return 0; }
EOF
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -Wno-int-conversion -DHAVE_CONFIG_H \
	  -DAUDIO_ENABLED=1 -DSRC_DIR=\"${TERMUX_PREFIX}/share/lbreakout2\" -DHI_DIR=\"${TERMUX_PREFIX}/var/games/lbreakout2\" \
	  -I. -Icommon -Igui -Igame -Iclient ${PKG_CFLAGS} ${CFLAGS:-} \
	  android_privdrop_stub.c common/*.c $(find gui -name '*.c' ! -name 'list.c' | sort) game/*.c client/*.c \
	  -o lbreakout2 \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${PKG_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 lbreakout2 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lbreakout2"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/lbreakout2" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/lbreakout2"
	for d in gfx gui_theme levels sounds themes; do
	  if [ -d "client/$d" ]; then cp -R "client/$d" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/lbreakout2/"; fi
	done
	if [ -f client/empty.hscr ]; then install -m644 client/empty.hscr "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/lbreakout2/lbreakout2.hscr"; fi
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/lbreakout2.desktop"
[Desktop Entry]
Type=Application
Name=LBreakout2
Comment=Ball-and-paddle arcade game
Exec=lbreakout2
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/lbreakout2" 2>/dev/null || true
	fi
}
