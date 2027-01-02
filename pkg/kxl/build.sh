TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/kxl"
TERMUX_PKG_DESCRIPTION="X11 game development library"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.2.4"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/k/kxl/kxl_1.2.4.orig.tar.gz"
TERMUX_PKG_SHA256="87264e3de5c309b78cdca63a48f0331356af57865faf2d3c5d907cd5a984f54e"
TERMUX_PKG_DEPENDS="libx11, pulseaudio"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's|KXL_Root->WinFont = XLoadQueryFont(KXL_Root->Display, str);|KXL_Root->WinFont = XLoadQueryFont(KXL_Root->Display, str); if (!KXL_Root->WinFont) KXL_Root->WinFont = XLoadQueryFont(KXL_Root->Display, "fixed");|' src/KXLvisual.c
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
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	CFLAGS="${CFLAGS:-} -O2 -fPIC -fcommon -DUSE_PULSEAUDIO -Wno-implicit-function-declaration -Wno-int-conversion -I${TERMUX_PREFIX}/include"
	LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -Wl,-soname,libKXL.so"
	"${CC}" ${CFLAGS} -shared ${LDFLAGS} -o src/libKXL.so src/KXLmisc.c src/KXLsound.c src/KXLvisual.c src/KXLimage.c -lX11 -lpulse-simple -lpulse -lm
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/include" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/aclocal"
	install -m 755 src/libKXL.so "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib/libKXL.so"
	ln -sf libKXL.so "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib/libKXL-1.2.4.so"
	install -m 644 src/KXL.h "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/include/KXL.h"
	if [ -f KXL.m4 ]; then install -m 644 KXL.m4 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/aclocal/KXL.m4"; fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib/libKXL.so" 2>/dev/null || true
	fi
}
