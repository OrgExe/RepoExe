TERMUX_PKG_HOMEPAGE="https://www.linux-games.com/penguin-command/"
TERMUX_PKG_DESCRIPTION="Missile command clone"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.6.11"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/p/penguin-command/penguin-command_1.6.11.orig.tar.gz"
TERMUX_PKG_SHA256="659c7b5f3f968f386e820cf7387d88c0a61c17dfbdb005bd85f8e93c537e89d6"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, zlib"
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
	"${CC_BIN}" -O2 -Wno-implicit-function-declaration -DDATADIR=\"${TERMUX_PREFIX}/share/penguin-command\" -DHAVE_LIBSDL_MIXER=1 \
	  -Isrc ${SDL_CFLAGS} ${CFLAGS:-} \
	  src/main.c src/game.c src/gfx.c src/missile.c src/shot.c src/shot2.c \
	  src/explosion.c src/SFont.c src/wave.c src/sound.c src/bomb.c \
	  src/options.c src/mouse.c src/joystick.c src/SDL_gfxPrimitives.c \
	  -o penguin-command \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lz -lm
}

termux_step_make_install() {
	install -Dm755 penguin-command "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/penguin-command"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/penguin-command"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/penguin-command/"
	install -Dm644 penguin-command.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/penguin-command.6"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/penguin-command.desktop"
[Desktop Entry]
Type=Application
Name=Penguin Command
Comment=Missile Command clone
Exec=penguin-command
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/penguin-command" 2>/dev/null || true
	fi
}
