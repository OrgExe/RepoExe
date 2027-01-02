TERMUX_PKG_HOMEPAGE="https://web.archive.org/web/20190825165927/http://www.fovea.cc/flobopuyo-en"
TERMUX_PKG_DESCRIPTION="Clone of the Puyo Puyo game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.20"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/f/flobopuyo/flobopuyo_0.20.orig.tar.gz"
TERMUX_PKG_SHA256="bcad1be163b597b71d7dec33891e96fae85a0c09ecba6b7e70707d30af1eceb2"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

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
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	cat <<EOF > "${TMPDIR:-/tmp}/sdl-config-wrap"
#!/bin/sh
exec /bin/sh "${TERMUX_PREFIX}/bin/sdl-config" "\$@"
EOF
	chmod +x "${TMPDIR:-/tmp}/sdl-config-wrap"
	sed -i 's|bool PuyoPuyo::isFalling();|bool isFalling();|g' PuyoGame.h
	sed -i '1i #include <stdint.h>' PuyoGame.cpp
	sed -i 's|(PuyoState)(int)(sequenceItems.getElementAt(sequence))|(PuyoState)(intptr_t)(sequenceItems.getElementAt(sequence))|g' PuyoGame.cpp
	sed -i 's|if (markedPuyo->getPuyoState() == PUYO_MARKED) {|if (markedPuyo != NULL \&\& markedPuyo->getPuyoState() == PUYO_MARKED) {|' PuyoGame.cpp
	sed -i 's|dataFolder = DATADIR;|dataFolder = "'"${TERMUX_PREFIX}"'/share/games/flobopuyo";|g' main.cpp
	sed -i 's|fprintf(stderr, "elt\[%d\]=%d ", i, (int)getElementAt(i));|fprintf(stderr, "elt[%d]=%p ", i, getElementAt(i));|g' IosVector.cpp
	sed -i 's|&& g++ |\&\& $(CXX) |g' Makefile
	sed -i 's|^CFLAGS=.*|CFLAGS= -O2 -std=c++03 -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL|' Makefile
	make -j"${NPROC:-2}" TARGET_ARCH="" SDL_CONFIG="${TMPDIR:-/tmp}/sdl-config-wrap" CC="${CXX}" CXX="${CXX}" ENABLE_AUDIO=true ENABLE_OPENGL=false PREFIX="${TERMUX_PREFIX}" DATADIR="${TERMUX_PREFIX}/share/games/flobopuyo" LDFLAGS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lSDL_image -lSDL_mixer -lSDL -lm"
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/flobopuyo" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	install -m 755 flobopuyo "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/flobopuyo"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/flobopuyo/"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/flobopuyo.desktop"
[Desktop Entry]
Type=Application
Name=FloboPuyo
Comment=Clone of the Puyo Puyo game
Exec=flobopuyo
Categories=Game;LogicGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/flobopuyo" 2>/dev/null || true
	fi
}
