import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'plasma-mobile',
  version: '6.7.5',
  revision: 1,
  auto_update: true,
  update_strategy: 'git_tag',
  component: 'gui',
  section: 'x11',
  interface: 'gui',
  arches: ['aarch64', 'x86_64'],
  heavy_build: true,
  tags: ['interface::x11', 'uitoolkit::qt', 'role::program'],
  description:
    'Plasma Mobile shell for Wayland\n KDE Plasma user interface tailored for mobile devices and touchscreens, built on top of KWin Wayland.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://plasma-mobile.org',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://download.kde.org/stable/plasma/{version}/plasma-mobile-{version}.tar.xz',
  sha256: 'e25d53707be3bf86aad2b2712bcdcb9133f7c75a54c434724de5663aa78b773f',
  build_deps: [
    'extra-cmake-modules',
    'kf6-kauth',
    'kf6-kcmutils',
    'kf6-kcmutils-cross-tools',
    'kf6-kconfig',
    'kf6-kconfig-cross-tools',
    'kf6-kcoreaddons',
    'kf6-kcoreaddons-cross-tools',
    'kf6-kdbusaddons',
    'kf6-kglobalaccel',
    'kf6-ki18n',
    'kf6-ki18n-cross-tools',
    'kf6-kio',
    'kf6-kirigami',
    'kirigami-addons',
    'kf6-kitemmodels',
    'kf6-kjobwidgets',
    'kf6-knotifications',
    'kf6-kpackage',
    'kf6-kpackage-cross-tools',
    'kf6-kservice',
    'kf6-kwindowsystem',
    'kpipewire',
    'kwayland',
    'kwin',
    'layer-shell-qt',
    'libepoxy',
    'libkscreen',
    'libplasma',
    'libudev-zero',
    'libwayland',
    'libwayland-cross-scanner',
    'libwayland-protocols',
    'libxcb',
    'plasma-activities',
    'plasma-wayland-protocols',
    'plasma-workspace',
    'qcoro',
    'qcoro-static',
    'qt6-qtbase',
    'qt6-qtbase-cross-tools',
    'qt6-qtbase-gtk-platformtheme',
    'qt6-qtdeclarative',
    'qt6-qtdeclarative-cross-tools',
    'qt6-qtsensors',
    'qt6-qtsvg',
    'qt6-qtsvg-cross-tools',
    'qt6-qttools',
    'qt6-qttools-cross-tools',
    'qt6-qtwayland',
    'qt6-qtwayland-cross-tools',
    'vulkan-headers',
  ],
  deps: [
    'kf6-kauth',
    'kf6-kcmutils',
    'kf6-kconfig',
    'kf6-kcoreaddons',
    'kf6-kdbusaddons',
    'kf6-kglobalaccel',
    'kf6-ki18n',
    'kf6-kio',
    'kf6-kirigami',
    'kirigami-addons',
    'kf6-kitemmodels',
    'kf6-kjobwidgets',
    'kf6-knotifications',
    'kf6-kpackage',
    'kf6-kservice',
    'kf6-kwindowsystem',
    'kpipewire',
    'kwayland',
    'kwin',
    'layer-shell-qt',
    'libepoxy',
    'libkscreen',
    'libplasma',
    'libudev-zero',
    'libwayland',
    'libxcb',
    'plasma-activities',
    'plasma-pa',
    'plasma-workspace',
    'qcoro',
    'qt6-qtbase',
    'qt6-qtdeclarative',
    'qt6-qtsensors',
    'qt6-qtwayland',
  ],
  phases: {
    configure: `set -e
export SCCACHE_DISABLE=1
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CMAKE_PROCESSOR="aarch64"; TRIPLE="aarch64-linux-android24" ;;
  arm) CMAKE_PROCESSOR="armv7-a"; TRIPLE="armv7a-linux-androideabi24" ;;
  x86_64) CMAKE_PROCESSOR="x86_64"; TRIPLE="x86_64-linux-android24" ;;
  i686) CMAKE_PROCESSOR="i686"; TRIPLE="i686-linux-android24" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
export PKG_CONFIG_LIBDIR="\${PREFIX}/lib/pkgconfig:\${PREFIX}/share/pkgconfig"
cmake -B build -G Ninja \\
  -DCMAKE_SYSTEM_NAME=Linux \\
  -DCMAKE_SYSTEM_PROCESSOR="\${CMAKE_PROCESSOR}" \\
  -DCMAKE_C_COMPILER="\${NDK_BIN}/\${TRIPLE}-clang" \\
  -DCMAKE_CXX_COMPILER="\${NDK_BIN}/\${TRIPLE}-clang++" \\
  -DCMAKE_AR="\${NDK_BIN}/llvm-ar" \\
  -DCMAKE_RANLIB="\${NDK_BIN}/llvm-ranlib" \\
  -DCMAKE_STRIP="\${NDK_BIN}/llvm-strip" \\
  -DCMAKE_BUILD_TYPE=Release \\
  -DCMAKE_INSTALL_PREFIX="\${PREFIX}" \\
  -DCMAKE_INSTALL_LIBDIR=lib \\
  -DCMAKE_PREFIX_PATH="\${PREFIX};\${PREFIX}/opt/qt6/cross/lib/cmake;\${PREFIX}/opt/kf6/cross/lib/cmake" \\
  -DCMAKE_FIND_ROOT_PATH="\${PREFIX}" \\
  -DCMAKE_FIND_ROOT_PATH_MODE_PROGRAM=NEVER \\
  -DCMAKE_FIND_ROOT_PATH_MODE_LIBRARY=ONLY \\
  -DCMAKE_FIND_ROOT_PATH_MODE_INCLUDE=ONLY \\
  -DCMAKE_FIND_ROOT_PATH_MODE_PACKAGE=ONLY \\
  -DCMAKE_C_FLAGS="\${CFLAGS:-} -I\${PREFIX}/include" \\
  -DCMAKE_CXX_FLAGS="\${CXXFLAGS:-} -I\${PREFIX}/include" \\
  -DCMAKE_EXE_LINKER_FLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -landroid-shmem" \\
  -DCMAKE_SHARED_LINKER_FLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -landroid-shmem" \\
  -DCMAKE_MODULE_LINKER_FLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -landroid-shmem" \\
  -DQT_HOST_PATH="\${PREFIX}/opt/qt6/cross" \\
  -DKF6_HOST_TOOLING="\${PREFIX}/opt/kf6/cross/lib/cmake" \\
  -DWaylandScanner_EXECUTABLE="\${PREFIX}/opt/libwayland/cross/bin/wayland-scanner" \\
  -DWAYLAND_SCANNER="\${PREFIX}/opt/libwayland/cross/bin/wayland-scanner" \\
  -DGETTEXT_MSGFMT_EXECUTABLE=/usr/bin/msgfmt \\
  -DGETTEXT_MSGMERGE_EXECUTABLE=/usr/bin/msgmerge \\
  -DKDE_INSTALL_QMLDIR=lib/qt6/qml \\
  -DKDE_INSTALL_QTPLUGINDIR=lib/qt6/plugins \\
  -DBUILD_TESTING=OFF \\
  -DINSTALL_SYSTEMD_SERVICE=OFF \\
  -DCMAKE_INTERPROCEDURAL_OPTIMIZATION=OFF
`,
    make: `ninja -C build -j"$(nproc)"
`,
    install: `set -e
DESTDIR="\${DESTDIR}" ninja -C build install
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  find "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/lib" -type f -exec termux-elf-cleaner {} + 2>/dev/null || true
fi
`,
    test: elfTest('plasma-mobile-envmanager'),
  },
});
