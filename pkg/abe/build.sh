TERMUX_PKG_HOMEPAGE="https://abe.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Scrolling, platform-jumping, key-collecting game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1+dfsg"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/a/abe/abe_1.1+dfsg.orig.tar.gz"
TERMUX_PKG_SHA256="7da9e237bd16448b6d9f79193a3898aaef52dd9d2653e30a67b817f6b4d47d48"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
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
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
	"${CC_BIN}" -O2 -DHAVE_LIBSDL_MIXER=1 -DBASE_DIR="${TERMUX_PREFIX}/share/abe" \
	  -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/Directories.c src/Editor.c src/Font.c src/Game.c src/Icons.c \
	  src/Image.c src/Main.c src/Map.c src/MapIO.c src/Menu.c \
	  src/Monster.c src/Sound.c src/Splash.c src/Trans.c src/Util.c \
	  -o abe \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 abe "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/abe"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/abe"
	cp -R images maps sounds savegame "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/abe/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/abe.desktop"
[Desktop Entry]
Type=Application
Name=Abe's Amazing Adventure
Comment=Scrolling platform-jumping game
Exec=abe
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/abe" 2>/dev/null || true
	fi
}
