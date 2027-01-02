TERMUX_PKG_HOMEPAGE="https://github.com/Unity-Technologies/qstat"
TERMUX_PKG_DESCRIPTION="Command-line tool for querying online game servers"
TERMUX_PKG_LICENSE="Artistic-1.0"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.18"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="git+https://github.com/Unity-Technologies/qstat.git"
TERMUX_PKG_GIT_BRANCH="v2.18"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CFLAGS="${CFLAGS}"
	export LDFLAGS="${LDFLAGS}"
	export QSTAT_VERSION="2.18"
	autoreconf -fi
	./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --sysconfdir="${TERMUX_PREFIX}/etc" ac_cv_func_strnstr=no
}

termux_step_make() {
	set -e
	export QSTAT_VERSION="2.18"
	make -j4
}

termux_step_make_install() {
	set -e
	make install DESTDIR="${TERMUX_PKG_MASSAGEDIR}"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/qstat" 2>/dev/null || true
	fi
}
