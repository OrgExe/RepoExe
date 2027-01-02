TERMUX_PKG_HOMEPAGE="https://invent.kde.org/plasma/kwin"
TERMUX_PKG_DESCRIPTION="Easy to use, but flexible, Wayland compositor for KDE Plasma"
TERMUX_PKG_LICENSE="LGPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="6.7.6"
TERMUX_PKG_REVISION=4
TERMUX_PKG_SRCURL="https://download.kde.org/stable/plasma/6.7.6/kwin-6.7.6.tar.xz"
TERMUX_PKG_SHA256="60c5958f0cc1015e79c03ced3bdacd348d33861df5dd992f7b3aa19f74a89f7e"
TERMUX_PKG_DEPENDS="aurorae, breeze, kdecoration, kf6-kauth, kf6-kcmutils, kf6-kcolorscheme, kf6-kconfig, kf6-kcoreaddons, kf6-kcrash, kf6-kdeclarative, kf6-kglobalaccel, kf6-kguiaddons, kf6-ki18n, kf6-kidletime, kf6-kirigami, kf6-kitemmodels, kf6-knewstuff, kf6-knotifications, kf6-kpackage, kf6-kservice, kf6-ksvg, kf6-kwidgetsaddons, kf6-kwindowsystem, kf6-kxmlgui, kglobalacceld, knighttime, kwayland, libcanberra, libdisplay-info, libdrm, libepoxy, libevdev, libinput, libplasma, libqaccessibilityclient-qt6, libudev-zero, libwayland, libx11, libxcb, libxcvt, libxi, libxkbcommon, littlecms, mesa, plasma-activities, qt6-qt5compat, qt6-qtbase, qt6-qtdeclarative, qt6-qtsensors, qt6-qtsvg, qt6-qttools, qt6-qtwayland, vulkan-loader-generic, xcb-util-cursor, xcb-util-keysyms, xcb-util-wm"
TERMUX_PKG_BUILD_DEPENDS="extra-cmake-modules, kf6-kcmutils-cross-tools, kf6-kconfig-cross-tools, kf6-kcoreaddons-cross-tools, kf6-ki18n-cross-tools, kf6-kpackage-cross-tools, libwayland-cross-scanner, libwayland-protocols, mesa-dev, plasma-wayland-protocols, qt6-qt5compat-cross-tools, qt6-qtbase-cross-tools, qt6-qtbase-gtk-platformtheme, qt6-qtdeclarative-cross-tools, qt6-qtsvg-cross-tools, qt6-qttools-cross-tools, qt6-qtwayland-cross-tools, vulkan-headers"
TERMUX_PKG_BLACKLISTED_ARCHES="arm, i686"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	export SCCACHE_DISABLE=1
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CMAKE_PROCESSOR="aarch64"; TRIPLE="aarch64-linux-android24" ;;
	  arm) CMAKE_PROCESSOR="armv7-a"; TRIPLE="armv7a-linux-androideabi24" ;;
	  x86_64) CMAKE_PROCESSOR="x86_64"; TRIPLE="x86_64-linux-android24" ;;
	  i686) CMAKE_PROCESSOR="i686"; TRIPLE="i686-linux-android24" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export PKG_CONFIG_LIBDIR="${TERMUX_PREFIX}/lib/pkgconfig:${TERMUX_PREFIX}/share/pkgconfig"
	env -u CC -u CXX -u AR -u RANLIB -u STRIP -u CFLAGS -u CXXFLAGS -u LDFLAGS -u PKG_CONFIG_LIBDIR -u PKG_CONFIG_PATH \
	  cmake -S src/wayland/tools -B build-host-tools -G Ninja \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX}/opt/qt6/cross" \
	  -DECM_DIR="${TERMUX_PREFIX}/share/ECM/cmake" \
	  -DCMAKE_BUILD_RPATH="${TERMUX_PREFIX}/opt/qt6/cross/lib"
	ninja -C build-host-tools -j"$(nproc)"
	cmake -B build -G Ninja \
	  -DCMAKE_SYSTEM_NAME=Linux \
	  -DCMAKE_SYSTEM_PROCESSOR="${CMAKE_PROCESSOR}" \
	  -DCMAKE_C_COMPILER="${NDK_BIN}/${TRIPLE}-clang" \
	  -DCMAKE_CXX_COMPILER="${NDK_BIN}/${TRIPLE}-clang++" \
	  -DCMAKE_AR="${NDK_BIN}/llvm-ar" \
	  -DCMAKE_RANLIB="${NDK_BIN}/llvm-ranlib" \
	  -DCMAKE_STRIP="${NDK_BIN}/llvm-strip" \
	  -DCMAKE_BUILD_TYPE=Release \
	  -DCMAKE_INSTALL_PREFIX="${TERMUX_PREFIX}" \
	  -DCMAKE_INSTALL_LIBDIR=lib \
	  -DCMAKE_PREFIX_PATH="${TERMUX_PREFIX};${TERMUX_PREFIX}/opt/qt6/cross/lib/cmake;${TERMUX_PREFIX}/opt/kf6/cross/lib/cmake" \
	  -DCMAKE_FIND_ROOT_PATH="${TERMUX_PREFIX}" \
	  -DCMAKE_FIND_ROOT_PATH_MODE_PROGRAM=NEVER \
	  -DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=ONLY \
	  -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=ONLY \
	  -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=ONLY \
	  -DCMAKE_C_FLAGS="${CFLAGS:-} -I${TERMUX_PREFIX}/include" \
	  -DCMAKE_CXX_FLAGS="${CXXFLAGS:-} -I${TERMUX_PREFIX}/include" \
	  -DCMAKE_EXE_LINKER_FLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -landroid-shmem" \
	  -DCMAKE_SHARED_LINKER_FLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -landroid-shmem" \
	  -DQT_HOST_PATH="${TERMUX_PREFIX}/opt/qt6/cross" \
	  -DKF6_HOST_TOOLING="${TERMUX_PREFIX}/opt/kf6/cross/lib/cmake" \
	  -DQTWAYLANDSCANNER_KDE_EXECUTABLE="$(pwd)/build-host-tools/qtwaylandscanner_kde" \
	  -DWaylandScanner_EXECUTABLE="${TERMUX_PREFIX}/opt/libwayland/cross/bin/wayland-scanner" \
	  -DWAYLAND_SCANNER="${TERMUX_PREFIX}/opt/libwayland/cross/bin/wayland-scanner" \
	  -DGETTEXT_MSGFMT_EXECUTABLE=/usr/bin/msgfmt \
	  -DGETTEXT_MSGMERGE_EXECUTABLE=/usr/bin/msgmerge \
	  -DKDE_INSTALL_QMLDIR=lib/qt6/qml \
	  -DKDE_INSTALL_QTPLUGINDIR=lib/qt6/plugins \
	  -DBUILD_TESTING=OFF \
	  -DKWIN_BUILD_SCREENLOCKER=OFF \
	  -DCMAKE_INTERPROCEDURAL_OPTIMIZATION=OFF
}

termux_step_make() {
	ninja -C build -j"$(nproc)"
}

termux_step_make_install() {
	set -e
	DESTDIR="${TERMUX_PKG_MASSAGEDIR}" ninja -C build install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  find "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib" -type f -exec termux-elf-cleaner {} + 2>/dev/null || true
	fi
}
