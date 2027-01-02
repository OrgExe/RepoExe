TERMUX_PKG_HOMEPAGE="https://slime.tuxfamily.org/"
TERMUX_PKG_DESCRIPTION="Unrealistic 2D volleyball game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.4.2+dfsg"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/s/slimevolley/slimevolley_2.4.2+dfsg.orig.tar.gz"
TERMUX_PKG_SHA256="c62e16778ec62f7529ec4ad5949e538a83d700e5cfed84a1a856ee3b657d9820"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-net, sdl-ttf"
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
#define DATA_DIR "${TERMUX_PREFIX}/share/slimevolley"
#define NET_SUPPORT 1
EOF
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_ttf SDL_net 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_ttf SDL_net 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_ttf -lSDL_net")"
	"${CC_BIN}" -O2 -fcommon \
	  -I. -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/audio.c src/clavier.c src/credits.c src/IA.c src/jeu.c \
	  src/menu_jeu.c src/menu_options.c src/menu_princ.c src/menu.c \
	  src/objet.c src/reseau.c src/reseau_inter.c \
	  src/slime.c src/echelle.c src/themes_general.c \
	  src/themes_std.c \
	  -o slimevolley \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 slimevolley "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/slimevolley"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/slimevolley"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/slimevolley/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/slimevolley.desktop"
[Desktop Entry]
Type=Application
Name=Slime Volley
Comment=Unrealistic 2D volleyball game
Exec=slimevolley
Categories=Game;SportsGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/slimevolley" 2>/dev/null || true
	fi
}
