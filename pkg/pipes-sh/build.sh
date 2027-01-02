TERMUX_PKG_HOMEPAGE="https://github.com/pipeseroni/pipes.sh"
TERMUX_PKG_DESCRIPTION="Animated pipes terminal screensaver"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.3.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/pipeseroni/pipes.sh.git"
TERMUX_PKG_GIT_BRANCH="v1.3.0"
TERMUX_PKG_DEPENDS="bash"
TERMUX_PKG_PLATFORM_INDEPENDENT=true
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	:
}

termux_step_make_install() {
	make install PREFIX="${TERMUX_PREFIX}" DESTDIR="${TERMUX_PKG_MASSAGEDIR}"
}
