TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/tetrinetx"
TERMUX_PKG_DESCRIPTION="Game server for TetriNET"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.13.16"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/t/tetrinetx/tetrinetx_1.13.16.orig.tar.gz"
TERMUX_PKG_SHA256="2b7210a0c8950c13e648d8abc36b7bca8ce58035999526301a715aacd40d15d4"
TERMUX_PKG_DEPENDS="adns"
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
	cd src
	sed -i 's/getdtablesize()/((int)sysconf(_SC_OPEN_MAX))/g' net.c
	sed -i 's|fatal("Can'\''t determine your hostname!",0);|{ strncpy(s, "localhost.localdomain", UHOSTLEN); s[UHOSTLEN] = 0; return; }|g' net.c
	${CC} ${CFLAGS} -O2 -fno-strength-reduce -Wall -fcommon -Wno-implicit-function-declaration -I"${TERMUX_PREFIX}/include" main.c -o ../tetrix.linux ${LDFLAGS} -L"${TERMUX_PREFIX}/lib" -Wl,-rpath="${TERMUX_PREFIX}/lib" -ladns
}

termux_step_make_install() {
	set -e
	install -Dm755 tetrix.linux "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tetrix"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tetrix" 2>/dev/null || true
	fi
}
