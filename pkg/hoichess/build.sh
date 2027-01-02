TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/hoichess"
TERMUX_PKG_DESCRIPTION="XBoard-compatible chess and xiangqi engine"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.22.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/h/hoichess/hoichess_0.22.0.orig.tar.gz"
TERMUX_PKG_SHA256="27a431dfc2671156e3180cf99b7b681b85b52e7bbe9776e2b95441bee603cf7a"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/ -lpthread//g' src/build/configure.d/check-pthread.sh src/Makefile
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
	CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	make -j4 compile \
	  CXX="${CXX}" \
	  CXXFLAGS="${CXXFLAGS} -O2" \
	  LDFLAGS="${LDFLAGS}" \
	  prefix="${TERMUX_PREFIX}"
}

termux_step_make_install() {
	set -e
	for bin in hoichess hoixiangqi; do
	  BIN_FILE="$(find build -name "$bin" -type f | head -n1)"
	  if [ -n "$BIN_FILE" ]; then
	    install -Dm755 "$BIN_FILE" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin"
	  fi
	  if [ -x "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin" ] && command -v termux-elf-cleaner >/dev/null 2>&1; then
	    termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/$bin" 2>/dev/null || true
	  fi
	done
}
