TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/cookietool"
TERMUX_PKG_DESCRIPTION="Team of programs to help you maintain your fortune database"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.5"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/c/cookietool/cookietool_2.5.orig.tar.gz"
TERMUX_PKG_SHA256="4406546da2f54ba69dbfe28e3f0a05c3a5e575c4143a2143ff1f2488ec0c0878"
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
	${CC} ${CFLAGS} -O2 -Wall -Wno-implicit-function-declaration -include stdlib.h -o cookietool cookietool.c strstuff.c compress.c cookio.c ${LDFLAGS}
	${CC} ${CFLAGS} -O2 -Wall -Wno-implicit-function-declaration -include stdlib.h -o cdbsplit cdbsplit.c strstuff.c cookio.c ${LDFLAGS}
	${CC} ${CFLAGS} -O2 -Wall -Wno-implicit-function-declaration -include stdlib.h -o cdbdiff cdbdiff.c strstuff.c compress.c cookio.c ${LDFLAGS}
}

termux_step_make_install() {
	set -e
	install -Dm755 cookietool "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/cookietool"
	install -Dm755 cdbsplit "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/cdbsplit"
	install -Dm755 cdbdiff "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/cdbdiff"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/cookietool" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/cdbsplit" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/cdbdiff" 2>/dev/null || true
	fi
}
