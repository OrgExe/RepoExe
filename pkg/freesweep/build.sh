TERMUX_PKG_HOMEPAGE="https://github.com/rwestlund/freesweep"
TERMUX_PKG_DESCRIPTION="Console Minesweeper game using ncurses"
TERMUX_PKG_LICENSE="GPL-2.0-only"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://github.com/rwestlund/freesweep.git"
TERMUX_PKG_GIT_BRANCH="v1.0.2"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	for f in config.sub config.guess; do
	  for src in "/usr/share/misc/$f" /usr/share/automake-*/"$f"; do
	    if [ -f "$src" ]; then
	      cp -f "$src" "$f"
	      break
	    fi
	  done
	done
	if ! sh ./config.sub x86_64-unknown-linux-gnu >/dev/null 2>&1; then
	  printf '#!/bin/sh
	echo "$1"
	' > config.sub
	  chmod +x config.sub
	fi
	if ! sh ./config.guess >/dev/null 2>&1; then
	  printf '#!/bin/sh
	echo "x86_64-unknown-linux-gnu"
	' > config.guess
	  chmod +x config.guess
	fi
}

termux_step_configure() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	TARGET_TUPLE="aarch64-linux-android"
	CLANG_PREFIX="aarch64-linux-android24"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) TARGET_TUPLE="aarch64-unknown-linux-gnu"; CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) TARGET_TUPLE="arm-unknown-linux-gnueabi"; CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) TARGET_TUPLE="x86_64-unknown-linux-gnu"; CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) TARGET_TUPLE="i686-unknown-linux-gnu"; CLANG_PREFIX="i686-linux-android24" ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export AR="${NDK_BIN}/llvm-ar"
	export RANLIB="${NDK_BIN}/llvm-ranlib"
	export CFLAGS="${CFLAGS} -I${TERMUX_PREFIX}/include"
	export LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib"
	export ac_cv_func_malloc_0_nonnull=yes
	export ac_cv_func_realloc_0_nonnull=yes
	./configure \
	  --build=i686-pc-linux-gnu \
	  --host="${TARGET_TUPLE}" \
	  --prefix="${TERMUX_PREFIX}" \
	  --with-ncurses-include-dir="${TERMUX_PREFIX}/include" \
	  --with-prefsdir="${TERMUX_PREFIX}/etc" \
	  --with-scoresdir="${TERMUX_PREFIX}/var/games"
}

termux_step_make() {
	TARGET_ARCH="" make -j4
}

termux_step_make_install() {
	install -Dm755 freesweep "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/freesweep"
	install -Dm644 sweeprc "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc/sweeprc"
	install -Dm644 freesweep.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/freesweep.6"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/freesweep" 2>/dev/null || true
	fi
}
