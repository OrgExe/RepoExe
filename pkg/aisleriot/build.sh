TERMUX_PKG_HOMEPAGE=https://wiki.gnome.org/Apps/AisleRiot
TERMUX_PKG_DESCRIPTION="GNOME solitaire card game collection"
TERMUX_PKG_LICENSE="GPL-3.0"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION=3.22.35
TERMUX_PKG_REVISION=6
TERMUX_PKG_SRCURL=git+https://gitlab.gnome.org/GNOME/aisleriot.git
TERMUX_PKG_GIT_BRANCH="${TERMUX_PKG_VERSION}"
TERMUX_PKG_DEPENDS="gtk3, guile, librsvg, libcanberra, libxml2"
TERMUX_PKG_BUILD_DEPENDS="desktop-file-utils, shared-mime-info, pulseaudio"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_EXTRA_CONFIGURE_ARGS="-Dwarning_level=0 -Dguile=3.0 -Dsound=true -Dtheme_kde=false"

termux_step_pre_configure() {
	export SCCACHE_DISABLE=1
	mkdir -p "${TERMUX_PREFIX}/bin" "${TERMUX_PREFIX}/host-bin"

	if [ -f games/guile-compile ]; then
		sed -i "s|^TARGET_PLATFORM=.*|TARGET_PLATFORM='${TERMUX_HOST_PLATFORM}'|" games/guile-compile
	fi

	for bin in guile-3.0 guile glib-compile-resources; do
		if command -v "$bin" >/dev/null 2>&1; then
			ln -sf "$(command -v "$bin")" "${TERMUX_PREFIX}/host-bin/${bin}"
		fi
	done
	export PATH="${TERMUX_PREFIX}/host-bin:${PATH}"
	CFLAGS="-Wno-error -Wno-packed -Wno-deprecated-declarations -Wno-format-nonliteral -Wno-cast-function-type-mismatch -Wno-unused-variable -Wno-unused-but-set-variable -Wno-unused-parameter -Wno-pragma-messages ${CFLAGS:-}"
	CXXFLAGS="-Wno-error -Wno-packed -Wno-deprecated-declarations -Wno-format-nonliteral -Wno-cast-function-type-mismatch -Wno-unused-variable -Wno-unused-but-set-variable -Wno-unused-parameter -Wno-pragma-messages ${CXXFLAGS:-}"
}

termux_step_post_make_install() {
	rm -rf "${TERMUX_PREFIX}/host-bin"
	rm -f "${TERMUX_PREFIX}/bin/guile"* "${TERMUX_PREFIX}/bin/guild"*
	rm -f "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/guile"* \
		"${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/guild"* \
		"${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/glib-compile-resources"
}
