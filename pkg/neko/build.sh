TERMUX_PKG_HOMEPAGE="https://nekovm.org/"
TERMUX_PKG_DESCRIPTION="The Neko VM Language"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.4.1"
TERMUX_PKG_SRCURL="https://github.com/HaxeFoundation/neko/archive/refs/tags/v2-4-1.tar.gz"
TERMUX_PKG_SHA256="702282028190dffa2078b00cca515b8e2ba889186a221df2226d2b6deb3ffaca"
TERMUX_PKG_DEPENDS="libgc, mbedtls, pcre2, zlib"
TERMUX_PKG_BLACKLISTED_ARCHES="arm, i686"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	NPROC="$(nproc)"
	SRC_DIR="$(pwd)"
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/neko-hostbuild-${TERMUX_ARCH}"
	rm -rf "${TERMUX_PKG_HOSTBUILD_DIR}"
	mkdir -p "${TERMUX_PKG_HOSTBUILD_DIR}"

	(
	  cd "${TERMUX_PKG_HOSTBUILD_DIR}"
	  unset DESTDIR CC CXX CFLAGS CXXFLAGS LDFLAGS CPPFLAGS AR RANLIB STRIP PKG_CONFIG_PATH PKG_CONFIG_LIBDIR
	  export PATH="/usr/bin:/bin:/usr/local/bin"
	  cmake -G Ninja "${TERMUX_PKG_SRCDIR}" \
	    -DCMAKE_BUILD_TYPE=Release \
	    -DSTATIC_DEPS=BoehmGC \
	    -DWITH_APACHE=OFF \
	    -DWITH_MYSQL=OFF \
	    -DWITH_SQLITE=OFF \
	    -DWITH_SSL=OFF \
	    -DWITH_UI=OFF \
	    -DWITH_REGEXP=OFF \
	    -DRUN_LDCONFIG=OFF
	  cmake --build . -j"${NPROC}"
	)

	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) ANDROID_ABI="arm64-v8a" ;;
	  x86_64) ANDROID_ABI="x86_64" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac

	cmake -B build -G Ninja \
	  -DCMAKE_TOOLCHAIN_FILE="${NDK:-/opt/android-ndk}/build/cmake/android.toolchain.cmake" \
	  -DANDROID_ABI="${ANDROID_ABI}" \
	  -DANDROID_PLATFORM=android-24 \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_EXE_LINKER_FLAGS="-Wl,-rpath=${TERMUX_PREFIX}/lib" \
	  -DWITH_APACHE=OFF \
	  -DWITH_MYSQL=OFF \
	  -DWITH_SQLITE=OFF \
	  -DWITH_UI=OFF \
	  -DRUN_LDCONFIG=OFF \
	  -DHOST_NEKO_BIN="${TERMUX_PKG_HOSTBUILD_DIR}/bin"
}

termux_step_make() {
	set -e
	cmake --build build -j"$(nproc)"
}

termux_step_make_install() {
	set -e
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/neko-hostbuild-${TERMUX_ARCH}"
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" cmake --install build
	if [ ! -e "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib/libneko.so" ]; then
	  echo "Error: SOVERSION guard check failed (missing lib/libneko.so)" >&2
	  exit 1
	fi
	rm -rf "${TERMUX_PKG_HOSTBUILD_DIR}"
}
