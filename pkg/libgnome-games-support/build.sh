TERMUX_PKG_HOMEPAGE="https://gitlab.gnome.org/GNOME/libgnome-games-support"
TERMUX_PKG_DESCRIPTION="Code shared between GNOME games"
TERMUX_PKG_LICENSE="LGPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.8.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://gitlab.gnome.org/GNOME/libgnome-games-support.git"
TERMUX_PKG_GIT_BRANCH="1.8.2"
TERMUX_PKG_DEPENDS="gtk3, libgee"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	command -v valac >/dev/null 2>&1 || (sudo apt-get update -qq && sudo apt-get install -yq --no-install-recommends valac)
}

termux_step_configure() {
	export SCCACHE_DISABLE=1
	export XDG_DATA_DIRS="${TERMUX_PREFIX}/share:${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
	mkdir -p "${TERMUX_PREFIX}/bin"
	mkdir -p "${TERMUX_PREFIX}/host-bin"
	if command -v glib-compile-resources >/dev/null 2>&1; then
	  ln -sf "$(command -v glib-compile-resources)" "${TERMUX_PREFIX}/host-bin/glib-compile-resources"
	  ln -sf "$(command -v glib-compile-resources)" "${TERMUX_PREFIX}/bin/glib-compile-resources"
	fi
	export PATH="${TERMUX_PREFIX}/host-bin:${PATH}"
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
	export XDG_DATA_DIRS="${TERMUX_PREFIX}/share:${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
	ninja -C build -j4
}

termux_step_make_install() {
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
	rm -rf "${TERMUX_PREFIX}/host-bin"
	rm -f "${TERMUX_PREFIX}/bin/glib-compile-resources" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/glib-compile-resources"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  for f in "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib/libgnome-games-support"*.so*; do
	    [ -f "$f" ] && termux-elf-cleaner "$f" 2>/dev/null || true
	  done
	fi
}
