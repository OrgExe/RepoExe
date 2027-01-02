TERMUX_PKG_HOMEPAGE="https://github.com/anaseto/boohu"
TERMUX_PKG_DESCRIPTION="Break Out Of Hareka's Underground roguelike"
TERMUX_PKG_LICENSE="ISC"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.13.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/anaseto/boohu.git"
TERMUX_PKG_GIT_BRANCH="v0.13.0"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; GOARCH="arm64" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; GOARCH="arm" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; GOARCH="amd64" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; GOARCH="386" ;;
	esac
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export GOPATH="${TMPDIR:-/tmp}/gopath"
	export GOSUMDB=off
	if [ ! -f go.mod ]; then
	  go mod init github.com/anaseto/boohu
	  go get github.com/nsf/termbox-go@v1.1.1
	fi
	CGO_ENABLED=1 GOOS=android GOARCH="${GOARCH}" CC="${CC}" go build -o boohu .
}

termux_step_make_install() {
	set -e
	install -Dm755 boohu "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/boohu"
	install -Dm644 boohu.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/boohu.6"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/boohu" 2>/dev/null || true
	fi
}
