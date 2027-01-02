TERMUX_PKG_HOMEPAGE="https://gitlab.com/esr/vms-empire"
TERMUX_PKG_DESCRIPTION="War game of the century (VMS Empire)"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.23"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://gitlab.com/esr/vms-empire.git"
TERMUX_PKG_GIT_BRANCH="1.23"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_AUTO_UPDATE=true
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
	make -j4 vms-empire \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -Wall -Wno-format-security -Wno-unused-parameter -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw" \
	  LIBS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -lncursesw"
}

termux_step_make_install() {
	set -e
	install -Dm755 vms-empire "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/vms-empire"
	ln -sf vms-empire "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/empire"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/vms-empire" 2>/dev/null || true
	fi
}
