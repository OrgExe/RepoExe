TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/tint"
TERMUX_PKG_DESCRIPTION="TINT Is Not Tetris — classic ncurses Tetris clone"
TERMUX_PKG_LICENSE="BSD-3-Clause"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.11"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/t/tint/tint_0.11.tar.xz"
TERMUX_PKG_SHA256="c0e57d77e15777885f6c65ea675ca85b7bc89da25aae72ceb81a2321b6b7734b"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i "s|SCOREFILE|\"${TERMUX_PREFIX}/var/games/tint.scores\"|" config.h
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
	make -j4 \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -Wall -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw" \
	  LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib" \
	  LDLIBS="-lncursesw"
}

termux_step_make_install() {
	install -Dm755 tint "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tint"
	install -Dm644 tint.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/tint.6"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/tint" 2>/dev/null || true
	fi
}
