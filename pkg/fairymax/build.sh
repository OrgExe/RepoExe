TERMUX_PKG_HOMEPAGE="https://home.hccnet.nl/h.g.muller/CVfairy.html"
TERMUX_PKG_DESCRIPTION="XBoard chess and chess-variant engine"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="5.0b"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/f/fairymax/fairymax_5.0b.orig.tar.gz"
TERMUX_PKG_SHA256="3e36ba168aa10179225f8dd6953d1c39c4cd4526572765b2e9c77717efe3e52f"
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
	make -j4 fairymax shamax maxqi \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -std=gnu89 -Wno-error=implicit-int -Wno-error=int-conversion -Wno-error=implicit-function-declaration" \
	  LDFLAGS="${LDFLAGS}" \
	  prefix="${TERMUX_PREFIX}" \
	  fairydir="${TERMUX_PREFIX}/share/games/fairymax"
}

termux_step_make_install() {
	set -e
	for bin in fairymax shamax maxqi; do
	  install -Dm755 "$bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin"
	  if command -v termux-elf-cleaner >/dev/null 2>&1; then
	    termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin" 2>/dev/null || true
	  fi
	done
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/fairymax"
	cp data/*.ini data/*.hash "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/fairymax/"
}
