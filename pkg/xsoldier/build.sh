TERMUX_PKG_HOMEPAGE="http://www.interq.or.jp/libra/oohara/xsoldier/index.html"
TERMUX_PKG_DESCRIPTION="Shoot-'em-up game with the \"not shooting\" bonus"
TERMUX_PKG_LICENSE="GPL-2.0-only"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.8"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/x/xsoldier/xsoldier_1.8.orig.tar.gz"
TERMUX_PKG_SHA256="4d1a60513a2738e5dc09a25b4ab7bdbcd88705a5cc7ef0ad6f27263b914cdae6"
TERMUX_PKG_DEPENDS="sdl, sdl-image"
TERMUX_PKG_BUILD_DEPENDS="libx11, libxpm"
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
#define PACKAGE "xsoldier"
#define VERSION "1.8"
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_IMAGE 1
#define HAVE_SDL 1
#define STDC_HEADERS 1
#define HAVE_UNISTD_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRING_H 1
#define HAVE_RAND 1
#define DATADIR "${TERMUX_PREFIX}/share"
#define LOCALSTATEDIR "${TERMUX_PREFIX}/var"
#define SCOREFILE "xsoldier.scores"
EOF
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image x11 xpm 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -I${TERMUX_PREFIX}/include -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image")"
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -DHAVE_CONFIG_H -DHAVE_SDL \
	  -I. ${SDL_CFLAGS} ${CFLAGS:-} \
	  boss.c callback.c common.c ending.c enemy.c enemyshot.c game.c \
	  graphic.c image.c input.c joystick.c main.c manage.c opening.c \
	  player.c score.c sin.c star.c \
	  -o xsoldier \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 xsoldier "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/xsoldier"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/xsoldier" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/xsoldier"
	cp -R pixmap/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/xsoldier/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/xsoldier.desktop"
[Desktop Entry]
Type=Application
Name=Xsoldier
Comment=Vertical arcade space shooter
Exec=xsoldier
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/xsoldier" 2>/dev/null || true
	fi
}
