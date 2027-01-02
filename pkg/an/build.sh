TERMUX_PKG_HOMEPAGE="https://salsa.debian.org/pm/an"
TERMUX_PKG_DESCRIPTION="Very fast anagram generator"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.2"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/pm/an.git"
TERMUX_PKG_GIT_BRANCH="1.2"
TERMUX_PKG_DEPENDS="libicu"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	set -e
	sed -i "s|/usr/share/dict/words|${TERMUX_PREFIX}/share/dict/words|g" an.h
	grep -q "${TERMUX_PREFIX}/share/dict/words" an.h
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
	make -j4 an \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -Wall -I${TERMUX_PREFIX}/include" \
	  CPPFLAGS="-D_BSD_SOURCE=1 -D_GNU_SOURCE=1 -I${TERMUX_PREFIX}/include" \
	  LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib" \
	  LIBS="-licuuc"
}

termux_step_make_install() {
	set -e
	install -Dm755 an "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/an"
	install -Dm644 an.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/an.6"
	if [ -f /usr/share/dict/words ]; then
	  install -Dm644 /usr/share/dict/words "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/dict/words"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/an" 2>/dev/null || true
	fi
}
