TERMUX_PKG_HOMEPAGE="https://github.com/dl8dtl/xonix"
TERMUX_PKG_DESCRIPTION="X11 arcade game capturing screen area"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.5"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/x/xonix/xonix_1.5.orig.tar.gz"
TERMUX_PKG_SHA256="2e34c8734ac317825d6a8522694aea02d5c8626dc29d4b1e0a080ed9bdbaba80"
TERMUX_PKG_DEPENDS="libx11, libxaw, libxmu, libxpm, libxt"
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
	X_CFLAGS="$(pkg-config --cflags x11 xaw7 xmu xpm xt 2>/dev/null || echo "-I${TERMUX_PREFIX}/include")"
	X_LIBS="$(pkg-config --libs x11 xaw7 xmu xpm xt 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lXaw -lXmu -lXt -lXpm -lX11")"
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -DUSE_X11 \
	  -DXONIXDIR=\"${TERMUX_PREFIX}/var/games/xonix\" \
	  -I. ${X_CFLAGS} ${CFLAGS:-} \
	  xonix.c x11.c stack.c \
	  -o xonix \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${X_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 xonix "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/xonix"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/xonix" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/X11/app-defaults"
	if [ -f Xonix.ad ]; then install -m644 Xonix.ad "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/X11/app-defaults/Xonix"; fi
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/xonix.desktop"
[Desktop Entry]
Type=Application
Name=Xonix
Comment=Classic territory-capture arcade game
Exec=xonix
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/xonix" 2>/dev/null || true
	fi
}
