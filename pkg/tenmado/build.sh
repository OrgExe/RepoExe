TERMUX_PKG_HOMEPAGE="http://www.interq.or.jp/libra/oohara/tenmado/index.html"
TERMUX_PKG_DESCRIPTION="Hard-core shoot 'em up game in blue-or-red world"
TERMUX_PKG_LICENSE="GPL-2.0-only"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.10"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/t/tenmado/tenmado_0.10.orig.tar.gz"
TERMUX_PKG_SHA256="e3279c52352147564850742735501f24c9264036a4faa819bfaa1eff772bf1b4"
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
	cat <<EOF > config.h
#define PACKAGE "tenmado"
#define VERSION "0.10"
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_IMAGE 1
#define STDC_HEADERS 1
#define DATADIR "${TERMUX_PREFIX}/share"
#define LOCALSTATEDIR "${TERMUX_PREFIX}/var"
EOF
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image")"
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -DHAVE_CONFIG_H \
	  -DDATADIR=\"${TERMUX_PREFIX}/share\" \
	  -DLOCALSTATEDIR=\"${TERMUX_PREFIX}/var\" \
	  -I. -Ihappy-L -Ilibbac -Ilibtenm ${SDL_CFLAGS} ${CFLAGS:-} \
	  *.c happy-L/*.c libbac/*.c libtenm/*.c \
	  -o tenmado \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 tenmado "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tenmado"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/tenmado/image" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/tenmado/default" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/tenmado"
	cp -R happy-L/image/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/tenmado/image/"
	cp -R happy-L/default/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/tenmado/default/"
	if [ -d save ]; then cp -R save/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/tenmado/" 2>/dev/null || true; fi
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/tenmado.desktop"
[Desktop Entry]
Type=Application
Name=Tenmado
Comment=Hard-core shoot 'em up game
Exec=tenmado
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tenmado" 2>/dev/null || true
	fi
}
