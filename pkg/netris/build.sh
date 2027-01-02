TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/netris"
TERMUX_PKG_DESCRIPTION="Free networked version of Tetris"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.52"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/n/netris/netris_0.52.orig.tar.gz"
TERMUX_PKG_SHA256="8bc770ebb2c3ead1611ca7a1a2f3d833e169536c78d53b3fcf49381164ee9706"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's|"s/-LFLAGS-/$LFLAGS/g"|"s\|-LFLAGS-\|$LFLAGS\|g"|g; s|"s/-COPT-/$COPT/g"|"s\|-COPT-\|$COPT\|g"|g; s|"s/-CEXTRA-/$CEXTRA/g"|"s\|-CEXTRA-\|$CEXTRA\|g"|g; s|"s/-LEXTRA-/$LEXTRA/g"|"s\|-LEXTRA-\|$LEXTRA\|g"|g; s|"s/-CC-/$CC/g"|"s\|-CC-\|$CC\|g"|g' Configure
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
	./Configure --cc "${CC}" \
	  --copt "${CFLAGS} -O2 -std=gnu89 -Wno-error=implicit-int -Wno-error=implicit-function-declaration -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw" \
	  --lextra "${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lncursesw"
	make -j4
}

termux_step_make_install() {
	install -Dm755 netris "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/netris"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/netris" 2>/dev/null || true
	fi
}
