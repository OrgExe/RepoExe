TERMUX_PKG_HOMEPAGE="https://gnurobbo.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Logic game ported from ATARI XE/XL"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.68+dfsg"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/g/gnurobbo/gnurobbo_0.68+dfsg.orig.tar.bz2"
TERMUX_PKG_SHA256="5a542aa210744ec600b232b02fdd1b7f8b03684f8ad92e1d48d8d0a32bbf69d6"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, sdl-ttf"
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
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer SDL_ttf 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer SDL_ttf 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer -lSDL_ttf")"
	"${CC_BIN}" -O2 -fcommon -DPLATFORM_PC -DVERSION=\"0.68\" -DPACKAGE_DATA_DIR=\"${TERMUX_PREFIX}/share/gnurobbo\" \
	  -DUSE_PIXMAP_FONT -DHAVE_MUSIC -DHAVE_DESIGNER \
	  -I. ${SDL_CFLAGS} ${CFLAGS:-} \
	  *.c \
	  -o gnurobbo \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 gnurobbo "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnurobbo"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/gnurobbo"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/gnurobbo/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/gnurobbo.desktop"
[Desktop Entry]
Type=Application
Name=GNU Robbo
Comment=Classic ATARI XE/XL logic puzzle game
Exec=gnurobbo
Categories=Game;LogicGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnurobbo" 2>/dev/null || true
	fi
}
