TERMUX_PKG_HOMEPAGE="https://wiki.gnome.org/Apps/Taquin"
TERMUX_PKG_DESCRIPTION="GNOME Taquin sliding-tile puzzle game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="3.38.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://gitlab.gnome.org/GNOME/gnome-taquin.git"
TERMUX_PKG_GIT_BRANCH="3.38.1"
TERMUX_PKG_DEPENDS="gtk3, gsound, librsvg"
TERMUX_PKG_BUILD_DEPENDS="desktop-file-utils, shared-mime-info"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	command -v valac >/dev/null 2>&1 || (sudo apt-get update -qq && sudo apt-get install -yq --no-install-recommends valac)
	for f in src/*.vala; do
	  [ -f "$f" ] || continue
	  perl -i -0777 -pe 's/(\[GtkChild\]\s+(?:private|protected|public|internal)\s+)(?!unowned\b)/\1unowned /g; s/(\[GtkChild\]\s+)(?!(?:private|protected|public|internal|unowned)\b)/\1unowned /g' "$f"
	done
	if [ -f src/overlayed-list.vala ]; then
	  sed -i -E 's/\bref (Box edit_mode_box|ListBox main_list_box|edit_mode_box|main_list_box)\b/\1/g' src/overlayed-list.vala
	fi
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
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnome-taquin" 2>/dev/null || true
	fi
}
