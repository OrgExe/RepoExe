TERMUX_PKG_HOMEPAGE="https://wiki.gnome.org/Apps/2048"
TERMUX_PKG_DESCRIPTION="GNOME 2048 sliding tile puzzle game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="50.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="git+https://gitlab.gnome.org/GNOME/gnome-2048.git"
TERMUX_PKG_GIT_BRANCH="50.2"
TERMUX_PKG_DEPENDS="gtk4, libadwaita, gettext"
TERMUX_PKG_BUILD_DEPENDS="desktop-file-utils, shared-mime-info"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	command -v valac >/dev/null 2>&1 || (sudo apt-get update -qq && sudo apt-get install -yq --no-install-recommends valac)
}

termux_step_configure() {
	export SCCACHE_DISABLE=1
	export XDG_DATA_DIRS="${TERMUX_PREFIX}/share:${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
	mkdir -p "${TERMUX_PREFIX}/bin" "${TERMUX_PREFIX}/lib"
	if [ ! -f "${TERMUX_PREFIX}/lib/libintl.so" ] && [ ! -f "${TERMUX_PREFIX}/lib/libintl.a" ]; then
	  printf 'INPUT(-lbionic_compat)
	' > "${TERMUX_PREFIX}/lib/libintl.a"
	fi
	mkdir -p "${TERMUX_PREFIX}/host-bin"
	if command -v glib-compile-resources >/dev/null 2>&1; then
	  ln -sf "$(command -v glib-compile-resources)" "${TERMUX_PREFIX}/host-bin/glib-compile-resources"
	  ln -sf "$(command -v glib-compile-resources)" "${TERMUX_PREFIX}/bin/glib-compile-resources"
	fi
	export PATH="${TERMUX_PREFIX}/host-bin:${PATH}"
	export CFLAGS="-Wno-error ${CFLAGS:-}"
	CROSS_FILE="/tmp/meson-cross.ini"
	if [ -n "${TMPDIR}" ] && [ -f "${TMPDIR}/meson-cross.ini" ]; then
	  CROSS_FILE="${TMPDIR}/meson-cross.ini"
	fi
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) RUST_TARGET="aarch64-linux-android" ;;
	  arm) RUST_TARGET="armv7-linux-androideabi" ;;
	  x86_64) RUST_TARGET="x86_64-linux-android" ;;
	  i686) RUST_TARGET="i686-linux-android" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	RUST_CROSS="${TMPDIR:-/tmp}/rust-cross.ini"
	printf '[binaries]
	rust = [%s, %s, %s]
	' "'rustc'" "'--target'" "'${RUST_TARGET}'" > "${RUST_CROSS}"
	sed -i "s|'src' / rust_target / meson.project_name()|'src' / '${RUST_TARGET}' / rust_target / meson.project_name()|" src/meson.build
	meson setup build \
	  --cross-file "${CROSS_FILE}" \
	  --cross-file "${RUST_CROSS}" \
	  --prefix="${TERMUX_PREFIX}" \
	  --libdir="${TERMUX_PREFIX}/lib" \
	  -Dwarning_level=0
}

termux_step_make() {
	export XDG_DATA_DIRS="${TERMUX_PREFIX}/share:${XDG_DATA_DIRS:-/usr/local/share:/usr/share}"
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64)
	    RUST_TARGET="aarch64-linux-android"
	    export CARGO_TARGET_AARCH64_LINUX_ANDROID_LINKER="${NDK_BIN}/aarch64-linux-android24-clang"
	    export CC_aarch64_linux_android="${NDK_BIN}/aarch64-linux-android24-clang"
	    ;;
	  arm)
	    RUST_TARGET="armv7-linux-androideabi"
	    export CARGO_TARGET_ARMV7_LINUX_ANDROIDEABI_LINKER="${NDK_BIN}/armv7a-linux-androideabi24-clang"
	    export CC_armv7_linux_androideabi="${NDK_BIN}/armv7a-linux-androideabi24-clang"
	    ;;
	  x86_64)
	    RUST_TARGET="x86_64-linux-android"
	    export CARGO_TARGET_X86_64_LINUX_ANDROID_LINKER="${NDK_BIN}/x86_64-linux-android24-clang"
	    export CC_x86_64_linux_android="${NDK_BIN}/x86_64-linux-android24-clang"
	    ;;
	  i686)
	    RUST_TARGET="i686-linux-android"
	    export CARGO_TARGET_I686_LINUX_ANDROID_LINKER="${NDK_BIN}/i686-linux-android24-clang"
	    export CC_i686_linux_android="${NDK_BIN}/i686-linux-android24-clang"
	    ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export CARGO_BUILD_TARGET="${RUST_TARGET}"
	export PKG_CONFIG_ALLOW_CROSS=1
	export GETTEXT_DIR="${TERMUX_PREFIX}"
	export RUSTFLAGS="-L ${TERMUX_PREFIX}/lib -L ${TMPDIR:-/tmp} -l bionic_compat -C link-arg=-Wl,-rpath=${TERMUX_PREFIX}/lib -C link-arg=-Wl,-rpath-link=${TERMUX_PREFIX}/lib ${RUSTFLAGS:-}"
	ninja -C build -j4
}

termux_step_make_install() {
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" meson install -C build --no-rebuild
	rm -rf "${TERMUX_PREFIX}/host-bin"
	rm -f "${TERMUX_PREFIX}/bin/glib-compile-resources" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/glib-compile-resources"
	if [ ! -x "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnome-2048" ] && [ -x "build/src/gnome-2048" ]; then
	  mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin"
	  cp -f "build/src/gnome-2048" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnome-2048"
	fi
	if [ ! -x "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnome-2048" ]; then
	  echo "Error: gnome-2048 binary missing from ${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnome-2048" >&2
	  exit 1
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/gnome-2048" 2>/dev/null || true
	fi
}
