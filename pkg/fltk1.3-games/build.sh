TERMUX_PKG_HOMEPAGE="https://www.fltk.org/"
TERMUX_PKG_DESCRIPTION="FLTK example games (blocks, checkers, sudoku)"
TERMUX_PKG_LICENSE="LGPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.3.9"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="git+https://github.com/fltk/fltk.git"
TERMUX_PKG_GIT_BRANCH="release-1.3.9"
TERMUX_PKG_DEPENDS="fltk, libx11"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	echo "No configure needed for standalone FLTK test games"
}

termux_step_make() {
	set -e
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) TRIPLE="aarch64-linux-android24" ;;
	  arm) TRIPLE="armv7a-linux-androideabi24" ;;
	  x86_64) TRIPLE="x86_64-linux-android24" ;;
	  i686) TRIPLE="i686-linux-android24" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	CXX="${NDK_BIN}/${TRIPLE}-clang++"
	mkdir -p build_games
	: > build_games/config.h
	for game in blocks checkers sudoku; do
	  "$CXX" -O2 -Ibuild_games -I"${TERMUX_PREFIX}/include" -L"${TERMUX_PREFIX}/lib" \
	    -Wl,-rpath="${TERMUX_PREFIX}/lib" \
	    "test/${game}.cxx" -o "build_games/${game}" \
	    -lfltk -lfltk_images -lX11 -lm
	done
}

termux_step_make_install() {
	set -e
	for game in blocks checkers sudoku; do
	  dest_name="$game"
	  if [ "$game" = "sudoku" ]; then
	    dest_name="fltk-sudoku"
	  fi
	  install -Dm755 "build_games/${game}" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/${dest_name}"
	  if command -v termux-elf-cleaner >/dev/null 2>&1; then
	    termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/${dest_name}" 2>/dev/null || true
	  fi
	done
}
