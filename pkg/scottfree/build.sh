TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/scottfree"
TERMUX_PKG_DESCRIPTION="Interpreter for Scott Adams format adventure games"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.14"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/s/scottfree/scottfree_1.14.orig.tar.gz"
TERMUX_PKG_SHA256="13117ab3023245a095186ad769c4feffa45c4c3c0e891d9d738bcae87d995ddb"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	ARCH_SEL="${TARGET_ARCH:-aarch64}"
	unset TARGET_ARCH
	case "${ARCH_SEL}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	esac
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	"${CC}" ${CFLAGS} -O2 -std=gnu89 -Wno-error=implicit-int -Wno-error=implicit-function-declaration -Wno-error=return-mismatch \
	  -I"${TERMUX_PREFIX}/include" -I"${TERMUX_PREFIX}/include/ncursesw" \
	  ScottCurses.c \
	  ${LDFLAGS} -L"${TERMUX_PREFIX}/lib" -Wl,-rpath="${TERMUX_PREFIX}/lib" -lncursesw \
	  -o ScottCurses
}

termux_step_make_install() {
	install -Dm755 ScottCurses "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/scottfree"
	ln -sf scottfree "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/ScottCurses"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/scottfree" 2>/dev/null || true
	fi
}
