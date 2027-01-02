TERMUX_PKG_HOMEPAGE="https://github.com/jdart1/Fathom"
TERMUX_PKG_DESCRIPTION="Syzygy endgame tablebase probing tool and library"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/jdart1/Fathom.git"
TERMUX_PKG_GIT_BRANCH="v1.0"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i '/#include <x86intrin.h>/d; s/__asm__("bsfq .*/idx = (size_t)__builtin_ctzll(b);/' src/tbprobe.c
}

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
	"${CC}" ${CFLAGS} -O2 -DTB_NO_THREADS -DTB_NO_HW_POP_COUNT -Isrc src/tbprobe.c src/apps/fathom.c ${LDFLAGS} -o fathom
}

termux_step_make_install() {
	install -Dm755 fathom "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/fathom"
	install -Dm644 src/tbprobe.h "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/include/tbprobe.h"
	install -Dm644 src/tbconfig.h "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/include/tbconfig.h"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/fathom" 2>/dev/null || true
	fi
}
