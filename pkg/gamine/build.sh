TERMUX_PKG_HOMEPAGE="https://salsa.debian.org/games-team/gamine"
TERMUX_PKG_DESCRIPTION="Interactive drawing game for young children"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.6"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/games-team/gamine.git"
TERMUX_PKG_GIT_BRANCH="upstream/1.6"
TERMUX_PKG_DEPENDS="gtk3, gstreamer"
TERMUX_PKG_BUILD_DEPENDS="desktop-file-utils, shared-mime-info"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	export SCCACHE_DISABLE=1
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CC="${NDK_BIN}/aarch64-linux-android24-clang" ;;
	  arm)           CC="${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
	  x86_64)        CC="${NDK_BIN}/x86_64-linux-android24-clang" ;;
	  i686)          CC="${NDK_BIN}/i686-linux-android24-clang" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	make -j4 \
	  CC="${CC}" \
	  PREFIX="${TERMUX_PREFIX}" \
	  SYSCONFDIR="${TERMUX_PREFIX}/etc" \
	  CFLAGS="-Wall -Wno-error ${CFLAGS:-}" \
	  LDFLAGS="${LDFLAGS:-}"
}

termux_step_make_install() {
	make install \
	  DESTDIR="${TERMUX_PKG_MASSAGEDIR}" \
	  PREFIX="${TERMUX_PREFIX}" \
	  SYSCONFDIR="${TERMUX_PREFIX}/etc"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gamine" 2>/dev/null || true
	fi
}
