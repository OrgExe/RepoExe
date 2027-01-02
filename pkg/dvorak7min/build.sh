TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/dvorak7min"
TERMUX_PKG_DESCRIPTION="Typing tutor to help learn the Dvorak keyboard layout"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.6.1+repack"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/d/dvorak7min/dvorak7min_1.6.1+repack.orig.tar.gz"
TERMUX_PKG_SHA256="4cdef8e4c8c74c28dacd185d1062bfa752a58447772627aded9ac0c87a3b8797"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/sys_errlist\[\([^]]*\)\]/strerror(\1)/g' dvorak7min.c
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
	make -j4 dvorak7min \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -Wall -DLIMIT_LENGTH=1024 -Wno-implicit-function-declaration -Dindex=strchr -Drindex=strrchr -include string.h -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw" \
	  LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib" \
	  LIBS="-lncursesw"
}

termux_step_make_install() {
	set -e
	install -Dm755 dvorak7min "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/dvorak7min"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/dvorak7min" 2>/dev/null || true
	fi
}
