TERMUX_PKG_HOMEPAGE="https://www.eglebbk.dds.nl/program/chess-index.html"
TERMUX_PKG_DESCRIPTION="Chess variant engine supporting UCI and XBoard"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.4.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/s/sjaakii/sjaakii_1.4.1.orig.tar.gz"
TERMUX_PKG_SHA256="acd4e76b3f31d19fe83d39a8eb652b11c47b189ff5f9dc4daaeea631dde492d1"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	export SCCACHE_DISABLE=1
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
	  arm) ANDROID_ABI="armeabi-v7a" ;;
	  x86_64) ANDROID_ABI="x86_64" ;;
	  i686) ANDROID_ABI="x86" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	cmake -S . -B build -G Ninja \
	  -DCMAKE_POLICY_VERSION_MINIMUM=3.5 \
	  -DCMAKE_TOOLCHAIN_FILE="${NDK:-/opt/android-ndk}/build/cmake/android.toolchain.cmake" \
	  -DANDROID_ABI="${ANDROID_ABI}" \
	  -DANDROID_PLATFORM=android-24 \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DWANT_NATIVE=OFF \
	  -DWANT_SSE42=OFF \
	  -DWANT_SSE3=OFF \
	  -DWANT_SSE2=OFF \
	  -DWANT_WERROR=OFF
}

termux_step_make() {
	ninja -C build -j4
}

termux_step_make_install() {
	set -e
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/sjaakii" 2>/dev/null || true
	fi
}
