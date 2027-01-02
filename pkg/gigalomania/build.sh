TERMUX_PKG_HOMEPAGE="http://gigalomania.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="2D real-time strategy god game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.1+ds1"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/g/gigalomania/gigalomania_1.0.1+ds1.orig.tar.xz"
TERMUX_PKG_SHA256="3addd1d6330dd49dd6a0f343b808a4513305c35759948aadb19790c4f78f72f3"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer, libtinyxml"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's|TinyXML/tinyxml.h|tinyxml.h|g' *.h *.cpp
	sed -i 's|defined(__ANDROID__)|defined(__GIGALOMANIA_JNI_DISABLED__)|g; s|#ifdef __ANDROID__|#ifdef __GIGALOMANIA_JNI_DISABLED__|g; s|#ifndef __ANDROID__|#ifndef __GIGALOMANIA_JNI_DISABLED__|g' *.h *.cpp
}

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	printf '#define DATADIR "%s/share/games/gigalomania"\n' "${TERMUX_PREFIX}" > datadir_cfg.h
	CXXFLAGS="${CXXFLAGS:-} -O2 -std=c++14 -include datadir_cfg.h -I. -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL2"
	LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	SRC="game.cpp gamestate.cpp gui.cpp image.cpp main.cpp panel.cpp player.cpp resources.cpp screen.cpp sector.cpp sound.cpp tutorial.cpp utils.cpp"
	OBJS=""
	for f in ${SRC}; do
	  o="${f%.cpp}.o"
	  "${CXX}" ${CXXFLAGS} -c "${f}" -o "${o}" || exit $?
	  OBJS="${OBJS} ${o}"
	done
	"${CXX}" ${OBJS} ${LDFLAGS} -lSDL2_image -lSDL2_mixer -lSDL2 -ltinyxml -lm -o gigalomania
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/gigalomania" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps"
	install -m 755 gigalomania "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gigalomania"
	cp -R gfx islands music sound "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/gigalomania/"
	if [ -f gigalomania64.png ]; then install -m 644 gigalomania64.png "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pixmaps/gigalomania.png"; fi
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/gigalomania.desktop"
[Desktop Entry]
Type=Application
Name=Gigalomania
Comment=2D real-time strategy god game
Exec=gigalomania
Icon=gigalomania
Categories=Game;StrategyGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gigalomania" 2>/dev/null || true
	fi
}
