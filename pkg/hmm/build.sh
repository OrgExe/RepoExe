TERMUX_PKG_HOMEPAGE="https://github.com/andywhite37/hmm"
TERMUX_PKG_DESCRIPTION="Haxe Module Manager - local haxelib installation helper"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="3.1.0"
TERMUX_PKG_SRCURL="https://github.com/andywhite37/hmm/archive/refs/tags/3.1.0.tar.gz"
TERMUX_PKG_SHA256="7b04d2f86db5a1c4c4367ba370424f94fc8e9ef60435e358ab68e7f02dc4d81d"
TERMUX_PKG_DEPENDS="git, haxe, neko"
TERMUX_PKG_BLACKLISTED_ARCHES="arm, i686"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	:
}

termux_step_make_install() {
	set -e
	install -Dm644 run.n "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/hmm/run.n"
	install -Dm644 haxelib.json "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/hmm/haxelib.json"
	install -Dm644 LICENSE "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/doc/hmm/LICENSE"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin"
	{
	  printf '#!%s/bin/sh\n' "${TERMUX_PREFIX}"
	  printf '_cwd="$(pwd)"\n'
	  printf 'cd "%s/share/hmm" || exit 1\n' "${TERMUX_PREFIX}"
	  printf 'exec "%s/bin/neko" "%s/share/hmm/run.n" "$@" "${_cwd}"\n' "${TERMUX_PREFIX}" "${TERMUX_PREFIX}"
	} > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/hmm"
	chmod 755 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/hmm"
}
