TERMUX_PKG_HOMEPAGE="http://colorcode.laebisch.com/"
TERMUX_PKG_DESCRIPTION="Advanced MasterMind code-breaking game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.8.7"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="http://colorcode.laebisch.com/download/ColorCode-0.8.7.tar.gz"
TERMUX_PKG_SHA256="10d6bb0ab532e603c30caf7fafc5541fa1de5c31f2e154ebc6e1bed410de182a"
TERMUX_PKG_DEPENDS="qt5-qtbase"
TERMUX_PKG_BUILD_DEPENDS="qt5-qtbase-cross-tools, qt5-qttools-cross-tools"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) TRIPLE="aarch64-linux-android24"; BARE_TRIPLE="aarch64-linux-android" ;;
	  arm) TRIPLE="armv7a-linux-androideabi24"; BARE_TRIPLE="armv7a-linux-androideabi" ;;
	  x86_64) TRIPLE="x86_64-linux-android24"; BARE_TRIPLE="x86_64-linux-android" ;;
	  i686) TRIPLE="i686-linux-android24"; BARE_TRIPLE="i686-linux-android" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	QMAKE_BIN="$PWD/.qmake-bin"
	mkdir -p "$QMAKE_BIN"
	printf '#!/bin/sh\nexec "%s" "$@"\n' "${NDK_BIN}/${TRIPLE}-clang" > "$QMAKE_BIN/${BARE_TRIPLE}-clang"
	printf '#!/bin/sh\nexec "%s" "$@"\n' "${NDK_BIN}/${TRIPLE}-clang++" > "$QMAKE_BIN/${BARE_TRIPLE}-clang++"
	chmod +x "$QMAKE_BIN/${BARE_TRIPLE}-clang" "$QMAKE_BIN/${BARE_TRIPLE}-clang++"
	if [ "$BARE_TRIPLE" = "armv7a-linux-androideabi" ]; then
	  cp "$QMAKE_BIN/${BARE_TRIPLE}-clang" "$QMAKE_BIN/arm-linux-androideabi-clang"
	  cp "$QMAKE_BIN/${BARE_TRIPLE}-clang++" "$QMAKE_BIN/arm-linux-androideabi-clang++"
	fi
	export PATH="$QMAKE_BIN:${TERMUX_PREFIX}/opt/qt/cross/bin:${NDK_BIN}:${PATH}"
	export CC="${NDK_BIN}/${TRIPLE}-clang"
	export CXX="${NDK_BIN}/${TRIPLE}-clang++"
	"${TERMUX_PREFIX}/opt/qt/cross/bin/qmake" src/colorcode.pro \
	  -spec "${TERMUX_PREFIX}/lib/qt/mkspecs/termux-cross" \
	  "QMAKE_CC=${CC}" \
	  "QMAKE_CXX=${CXX}" \
	  "QMAKE_LINK=${CXX}" \
	  "QMAKE_LINK_SHLIB=${CXX}" \
	  "QMAKE_AR=${NDK_BIN}/llvm-ar cqs" \
	  "QMAKE_NM=${NDK_BIN}/llvm-nm -P" \
	  "QMAKE_OBJCOPY=${NDK_BIN}/llvm-objcopy" \
	  "QMAKE_PKG_CONFIG=pkg-config" \
	  "QMAKE_STRIP=${NDK_BIN}/llvm-strip" \
	  "PREFIX=${TERMUX_PREFIX}"
}

termux_step_make() {
	make -j4
}

termux_step_make_install() {
	set -e
	install -Dm755 colorcode "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/colorcode"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/colorcode" 2>/dev/null || true
	fi
}
