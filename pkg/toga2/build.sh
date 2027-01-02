TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/toga2"
TERMUX_PKG_DESCRIPTION="UCI chess engine derived from Fruit"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="3.0.0.1SE1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/t/toga2/toga2_3.0.0.1SE1.orig.tar.gz"
TERMUX_PKG_SHA256="c66132c2ba7d5450298740d68204306125722d84f347d5c1a92af3c729bc488a"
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
	CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	make -C src -j4 toga2 \
	  CXX="${CXX}" \
	  CXXFLAGS="${CXXFLAGS} -O3 -fno-exceptions -fno-rtti -fstrict-aliasing -Wno-deprecated-register" \
	  LDFLAGS="${LDFLAGS} -lm -ldl"
}

termux_step_make_install() {
	set -e
	install -Dm755 src/toga2 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/toga2"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/toga2" 2>/dev/null || true
	fi
}
