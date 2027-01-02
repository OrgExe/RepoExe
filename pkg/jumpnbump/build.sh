TERMUX_PKG_HOMEPAGE="https://gitlab.com/LibreGames/jumpnbump"
TERMUX_PKG_DESCRIPTION="Cute multiplayer platformer game with bunnies"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.70"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://gitlab.com/LibreGames/jumpnbump.git"
TERMUX_PKG_GIT_BRANCH="1.70"
TERMUX_PKG_DEPENDS="sdl2, sdl2-mixer, sdl2-net, bzip2, zlib"
TERMUX_PKG_AUTO_UPDATE=true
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
	SDL_CFLAGS="$(pkg-config --cflags sdl2 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL2")"
	SDL_LIBS="$(pkg-config --libs sdl2 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL2")"
	# Build modify tools for host first so data/jumpbump.dat can be generated
	make -C modify TARGET_ARCH="" CC=gcc CFLAGS="-O2 -Wall" LDFLAGS=""
	mv gobpack gobpack.host
	mv jnbpack jnbpack.host
	# Clean host modify objects/binaries so NDK rebuilds them for target
	make -C modify clean TARGET_ARCH=""
	rm -f gobpack jnbpack jnbunpack
	sed -i 's|\.\./gobpack|../gobpack.host|g; s|\.\./jnbpack|../jnbpack.host|g' data/Makefile
	export CFLAGS="-Wall -O2 -ffast-math -funroll-loops -fno-common ${CFLAGS:-}"
	make -j4 \
	  TARGET_ARCH="" \
	  SYSINSTALL=1 \
	  PREFIX="${TERMUX_PREFIX}" \
	  GAMEDATADIR="${TERMUX_PREFIX}/share/games" \
	  CC="${CC_BIN}" \
	  SDL_CFLAGS="${SDL_CFLAGS}" \
	  SDL_LIBS="${SDL_LIBS}" \
	  LDFLAGS="-L${TERMUX_PREFIX}/lib ${LDFLAGS:-}"
}

termux_step_make_install() {
	make install \
	  TARGET_ARCH="" \
	  SYSINSTALL=1 \
	  DESTDIR="${TERMUX_PKG_MASSAGEDIR}" \
	  PREFIX="${TERMUX_PREFIX}" \
	  GAMEDATADIR="${TERMUX_PREFIX}/share/games" || exit $?
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  for bin in jumpnbump gobpack jnbpack jnbunpack; do
	    termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/${bin}" 2>/dev/null || true
	  done
	fi
}
