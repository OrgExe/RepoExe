TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/vodovod"
TERMUX_PKG_DESCRIPTION="Pipe connecting game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.10"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/v/vodovod/vodovod_1.10.orig.tar.gz"
TERMUX_PKG_SHA256="ba30919eed676e9d1ab7dc57b72813039eb658fa26442b921c29a489d5c082df"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	grep -rl '"data/' *.cpp *.h | xargs -r sed -i 's|"data/|"'"${TERMUX_PREFIX}"'/share/vodovod/data/|g'
	sed -i 's/bool operator<(const HiScore& h)/bool operator<(const HiScore\& h) const/g' hiscore.h
}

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
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
	"${CXX_BIN}" -O2 \
	  -I. ${SDL_CFLAGS} ${CXXFLAGS:-} \
	  game.cpp map.cpp resource.cpp main.cpp allmenus.cpp njamfont.cpp \
	  sutils.cpp menu.cpp hiscore.cpp effects.cpp config.cpp keys.cpp \
	  -o vodovod \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 vodovod "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/vodovod"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/vodovod"
	cp -R data "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/vodovod/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/vodovod.desktop"
[Desktop Entry]
Type=Application
Name=Vodovod
Comment=Pipe connecting puzzle game
Exec=vodovod
Categories=Game;LogicGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/vodovod" 2>/dev/null || true
	fi
}
