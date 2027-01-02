TERMUX_PKG_HOMEPAGE="https://www.ibiblio.org/pub/Linux/games/strategy/"
TERMUX_PKG_DESCRIPTION="3D chess for X11"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.8.1"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/3/3dchess/3dchess_0.8.1.orig.tar.gz"
TERMUX_PKG_SHA256="6fb21bb39aecb7f45e354648917a78db12d1046eee529d748b89d2240ee10148"
TERMUX_PKG_DEPENDS="libx11, libxaw, libxext, libxmu, libxpm, libxt"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/\bint bg;/Pixel bg;/' src/xif.c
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
	X_CFLAGS="$(pkg-config --cflags x11 xaw7 xext xmu xpm xt 2>/dev/null || echo "-I${TERMUX_PREFIX}/include")"
	X_LIBS="$(pkg-config --libs x11 xaw7 xext xmu xpm xt 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lXpm -lXaw -lXmu -lXext -lXt -lX11")"
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \
	  -DHAVE_UNISTD_H -DUNDO_ANY_MOVE -DVERSION=\"0.8.1\" \
	  -Iinclude ${X_CFLAGS} ${CFLAGS:-} \
	  src/init.c src/main.c src/engine.c src/piece.c src/stack.c \
	  src/ai.c src/xif.c src/xnet.c src/callbaks.c src/DrawingA.c \
	  -o 3Dc \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${X_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 3Dc "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/3Dc"
	ln -sf 3Dc "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/3dchess"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/doc/3dchess"
	if [ -f 3Dc-rules.html ]; then install -m644 3Dc-rules.html "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/doc/3dchess/"; fi
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/3dchess.desktop"
[Desktop Entry]
Type=Application
Name=3D Chess
Comment=3D chess game for X11
Exec=3Dc
Categories=Game;BoardGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/3Dc" 2>/dev/null || true
	fi
}
