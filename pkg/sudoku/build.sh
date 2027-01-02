TERMUX_PKG_HOMEPAGE="https://github.com/cinemast/sudoku"
TERMUX_PKG_DESCRIPTION="Console-based Sudoku board generator and solver"
TERMUX_PKG_LICENSE="Unlicense"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.5"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/cinemast/sudoku.git"
TERMUX_PKG_GIT_BRANCH="v1.0.5"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	set -e
	sed -i 's/static FILE default_template_file;/static char default_template_buf[64];\n#define default_template_file (*(FILE *)default_template_buf)/' sudoku.c
	grep -q default_template_buf sudoku.c
}

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	esac
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	"${CC}" ${CFLAGS} -DTEMPLATE="\"${TERMUX_PREFIX}/share/sudoku/template\"" -I"${TERMUX_PREFIX}/include" -I"${TERMUX_PREFIX}/include/ncursesw" sudoku.c -o sudoku ${LDFLAGS} -L"${TERMUX_PREFIX}/lib" -lncursesw
}

termux_step_make_install() {
	set -e
	install -Dm755 sudoku "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/sudoku"
	install -Dm644 template "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/sudoku/template"
	install -Dm644 sudoku.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/sudoku.6"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/sudoku" 2>/dev/null || true
	fi
}
