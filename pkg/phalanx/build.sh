TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/phalanx"
TERMUX_PKG_DESCRIPTION="Chess playing program with adjustable strength"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="25"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/p/phalanx/phalanx_25.orig.tar.gz"
TERMUX_PKG_SHA256="b3874d5dcd22c64626b2c955b18b27bcba3aa727855361a91eab57a6324b22dd"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i "s|/usr/local/lib/phalanx|${TERMUX_PREFIX}/share/games/phalanx|" phalanx.h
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
	mkdir -p .o
	make -f makefile -j4 \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -DGNUFUN" \
	  LDFLAGS="${LDFLAGS}"
}

termux_step_make_install() {
	install -Dm755 phalanx "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/phalanx"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/phalanx"
	cp eco.phalanx pbook.phalanx sbook.phalanx "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/phalanx/"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/phalanx" 2>/dev/null || true
	fi
}
