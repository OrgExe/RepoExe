TERMUX_PKG_HOMEPAGE="https://joeyh.name/code/filters/"
TERMUX_PKG_DESCRIPTION="Collection of amusing text filters"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.56"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/games-team/filters.git"
TERMUX_PKG_GIT_BRANCH="upstream/2.56"
TERMUX_PKG_DEPENDS="perl"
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
	AR="${NDK_BIN}/llvm-ar"
	printf 'extern int yylex(void);\nint main(void) { while (yylex()); return 0; }\n' > _fl_main.c
	printf 'int yywrap(void) { return 1; }\n' > _fl_yywrap.c
	"${CC}" ${CFLAGS} -c _fl_main.c -o _fl_main.o
	"${CC}" ${CFLAGS} -c _fl_yywrap.c -o _fl_yywrap.o
	"${AR}" rcs libfl.a _fl_main.o _fl_yywrap.o
	make \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -Wno-error=implicit-int -Wno-error=implicit-function-declaration" \
	  LDFLAGS="${LDFLAGS} -L$(pwd)"
}

termux_step_make_install() {
	set -e
	BUILD_BINS="jethro kraut cockney jive nyc ken ky00te newspeak nethackify scramble"
	SCRIPT_BINS="eleet b1ff chef jibberish upside-down rasterman studly fudd censor spammer uniencode pirate kenny scottish fanboy LOLCAT"
	for bin in $BUILD_BINS; do
	  install -Dm755 "$bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin"
	  if command -v termux-elf-cleaner >/dev/null 2>&1; then
	    termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin" 2>/dev/null || true
	  fi
	done
	for bin in $SCRIPT_BINS; do
	  install -Dm755 "$bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin"
	  sed -i "1s|^#!/usr/bin/perl|#!/data/data/com.termux/files/usr/bin/perl|" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin"
	done
	install -Dm644 filters.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/filters.6"
}
