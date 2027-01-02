TERMUX_PKG_HOMEPAGE="https://bitbucket.org/rpkrawczyk/rockdodger/"
TERMUX_PKG_DESCRIPTION="Dodge-the-rocks space arcade game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1.4"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/r/rockdodger/rockdodger_1.1.4.orig.tar.gz"
TERMUX_PKG_SHA256="75c12b6d38c4c3254e7902636311a972870a1417928df25d855e1da2a98d8969"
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
	make -j4 \
	  TARGET_ARCH="" \
	  CC="${CC_BIN}" \
	  prefix="${TERMUX_PREFIX}" \
	  datadir="${TERMUX_PREFIX}/share" \
	  gamesdir="${TERMUX_PREFIX}/var/games" \
	  COMPILEDATE="2025-01-01" \
	  OPTIONS="-DVERSION=\\\"1.1.4\\\" -DCOMPILEDATE=\\\"2025-01-01\\\" -O2 -DNDEBUG -Wall ${SDL_CFLAGS} -I${TERMUX_PREFIX}/include" \
	  LIBRARIES="${SDL_LIBS} -lm" \
	  LDFLAGS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-}"
}

termux_step_make_install() {
	install -Dm755 rockdodger "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/rockdodger"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/rockdodger/images"
	cp -R data/*.png data/*.wav data/*.aiff data/*.mod data/*.gif data/iff.* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/rockdodger/"
	cp -R data/images/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/rockdodger/images/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/rockdodger"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games"
	install -Dm644 rockdodger.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/rockdodger.6"
	install -Dm644 rockdodger.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/rockdodger.desktop"
	install -Dm644 rockdodger.icon.64x64.xpm "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps/rockdodger.xpm"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/rockdodger" 2>/dev/null || true
	fi
}
