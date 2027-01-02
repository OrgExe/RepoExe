TERMUX_PKG_HOMEPAGE="https://gitlab.com/meritous"
TERMUX_PKG_DESCRIPTION="Action-adventure dungeon crawl game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.5"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/m/meritous/meritous_1.5.orig.tar.gz"
TERMUX_PKG_SHA256="ed513a9210fbd0c88de5ca6b899af06d776e5da2e5ae6d97a7a09d68a76b49d7"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, zlib"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i '1i #include <locale.h>' src/levelblit.c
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
	"${CC_BIN}" -O2 -DDATADIR=\"${TERMUX_PREFIX}/share/meritous\" -DLOCALEDIR=\"${TERMUX_PREFIX}/share/locale\" \
	  -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/levelblit.c src/mapgen.c src/demon.c src/gamemap.c src/tiles.c \
	  src/save.c src/help.c src/audio.c src/boss.c src/ending.c src/i18n.c \
	  -o meritous \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lz -lm
}

termux_step_make_install() {
	install -Dm755 meritous "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/meritous"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/meritous"
	cp -R dat/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/meritous/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/meritous.desktop"
[Desktop Entry]
Type=Application
Name=Meritous
Comment=Action-adventure dungeon crawl game
Exec=meritous
Categories=Game;AdventureGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/meritous" 2>/dev/null || true
	fi
}
