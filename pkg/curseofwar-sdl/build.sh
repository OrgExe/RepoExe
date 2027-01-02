TERMUX_PKG_HOMEPAGE="https://github.com/a-nikolaev/curseofwar"
TERMUX_PKG_DESCRIPTION="Fast-paced real-time strategy game (SDL frontend)"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.3.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/a-nikolaev/curseofwar.git"
TERMUX_PKG_GIT_BRANCH="v1.3.0"
TERMUX_PKG_DEPENDS="sdl"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i '1i #include <netinet/in.h>' network.h network.c client.c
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
	SDL_CFLAGS="$(pkg-config --cflags sdl 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL")"
	TARGET_ARCH="" make -j4 \
	  SDL=yes \
	  CC="${CC_BIN}" \
	  PREFIX="${TERMUX_PREFIX}" \
	  INSTALL_DATA="${TERMUX_PREFIX}/share/curseofwar" \
	  CFLAGS="-Wall -O2 ${SDL_CFLAGS} ${CFLAGS:-}" \
	  LDFLAGS="-L${TERMUX_PREFIX}/lib ${LDFLAGS:-}" \
	  LDLIBS="-lm ${SDL_LIBS}"
}

termux_step_make_install() {
	install -Dm755 curseofwar-sdl "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/curseofwar-sdl"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/curseofwar/images"
	install -m644 images/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/curseofwar/images/"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/curseofwar-sdl" 2>/dev/null || true
	fi
}
