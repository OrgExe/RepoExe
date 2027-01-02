TERMUX_PKG_HOMEPAGE="http://dragontech.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Platform game inspired by Manic Miner and Jet Set Willy"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/p/pachi/pachi_1.0.orig.tar.gz"
TERMUX_PKG_SHA256="134a51773d5e441dc31aed4e57b3543afdefe2d8efedeaa05acb85cac0fa9c52"
TERMUX_PKG_DEPENDS="sdl, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CXX_BIN="${NDK_BIN}/aarch64-linux-android24-clang++" ;;
	  arm) CXX_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
	  x86_64) CXX_BIN="${NDK_BIN}/x86_64-linux-android24-clang++" ;;
	  i686) CXX_BIN="${NDK_BIN}/i686-linux-android24-clang++" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_mixer")"
	cat <<'EOF' > config.h
#define PACKAGE "pachi"
#define VERSION "1.0"
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_MIXER 1
#define STDC_HEADERS 1
EOF
	"${CXX_BIN}" -O2 -DDATADIR=\"${TERMUX_PREFIX}/share/pachi\" -DSCOREDIR=\"${TERMUX_PREFIX}/var/games/pachi\" \
	  -I. -Isrc ${SDL_CFLAGS} ${CXXFLAGS:-} \
	  src/faes.cpp \
	  -o pachi \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 pachi "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pachi"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pachi" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/pachi/data"
	cp -R Tgfx data fonts music sounds "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pachi/"
	install -Dm644 data/scores.dat "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/pachi/data/scores.dat"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/pachi.desktop"
[Desktop Entry]
Type=Application
Name=Pachi el Marciano
Comment=Retro platform game
Exec=pachi
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pachi" 2>/dev/null || true
	fi
}
