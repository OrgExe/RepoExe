TERMUX_PKG_HOMEPAGE="https://github.com/OrgExe/RepoExe"
TERMUX_PKG_DESCRIPTION="RepoExe APT package repository configuration (gui)"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_DEPENDS="repoexe"
TERMUX_PKG_PLATFORM_INDEPENDENT=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	:
}

termux_step_make_install() {
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc/apt/sources.list.d"

	RECIPE_DIR="${RECIPE_DIR:-pkg/repoexe-gui}"
	REPO_ROOT="$(cd "${RECIPE_DIR}/../.." 2>/dev/null && pwd || echo ".")"

	GPG_KEY=""
	if [ -f "${REPO_ROOT}/scripts/repoexe.gpg" ]; then
	  GPG_KEY="${REPO_ROOT}/scripts/repoexe.gpg"
	elif [ -f "../../scripts/repoexe.gpg" ]; then
	  GPG_KEY="../../scripts/repoexe.gpg"
	elif [ -f "scripts/repoexe.gpg" ]; then
	  GPG_KEY="scripts/repoexe.gpg"
	fi

	cat << 'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc/apt/sources.list.d/repoexe-gui.sources"
Types: deb
URIs: https://github.com/OrgExe/RepoExe/releases/download/
Suites: apt-gui/
Signed-By:
EOF
	if [ -n "$GPG_KEY" ] && [ -f "$GPG_KEY" ]; then
	  sed 's/^[[:space:]]*$/./; s/^/ /' "$GPG_KEY" >> "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc/apt/sources.list.d/repoexe-gui.sources"
	fi
}
