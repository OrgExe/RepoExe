TERMUX_PKG_HOMEPAGE="https://salsa.debian.org/games-team/gplanarity"
TERMUX_PKG_DESCRIPTION="Planarity graph untangling puzzle game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="17908"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/games-team/gplanarity.git"
TERMUX_PKG_GIT_BRANCH="upstream/17908"
TERMUX_PKG_DEPENDS="gtk3, freetype, fontconfig"
TERMUX_PKG_BUILD_DEPENDS="desktop-file-utils, shared-mime-info"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	export SCCACHE_DISABLE=1
	export CFLAGS="-Wno-error ${CFLAGS:-}"
	CROSS_FILE="/tmp/meson-cross.ini"
	if [ -n "${TMPDIR}" ] && [ -f "${TMPDIR}/meson-cross.ini" ]; then
	  CROSS_FILE="${TMPDIR}/meson-cross.ini"
	fi
	meson setup build \
	  --cross-file "${CROSS_FILE}" \
	  --prefix="${TERMUX_PREFIX}" \
	  --libdir="${TERMUX_PREFIX}/lib" \
	  -Dwarning_level=0
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gPlanarity" 2>/dev/null || true
	fi
}
