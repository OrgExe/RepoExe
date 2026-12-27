import { defineRecipe } from '@core/types.ts';

export default defineRecipe({
  name: 'qt5-qtquickcontrols',
  version: '5.15.18',
  revision: 1,
  auto_update: false,
  component: 'gui',
  section: 'libs',
  interface: 'gui',
  tags: ['uitoolkit::qt', 'interface::x11', 'role::shared-lib'],
  description:
    'Qt 5 Quick Controls 1 and Dialogs QML modules\n Provides QtQuick.Controls, QtQuick.Controls.Styles, QtQuick.Dialogs, and QtQuick.Extras\n QML modules for Qt 5 applications.',
  license: 'LGPL-3.0-only',
  homepage: 'https://www.qt.io/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source:
    'https://download.qt.io/archive/qt/5.15/{version}/submodules/qtquickcontrols-everywhere-opensource-src-{version}.tar.xz',
  sha256: '78b05bfac92bef099209aa56fdf4ca4558172583752f6736450fc0368bde01df',
  build_deps: [
    'qt5-qtbase',
    'qt5-qtbase-cross-tools',
    'qt5-qtdeclarative',
    'qt5-qtdeclarative-cross-tools',
  ],
  deps: ['qt5-qtbase', 'qt5-qtdeclarative'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    configure: `set -e
# Termux qt5-qtbase is built without accessibility; drop the qmake guard so modules build.
sed -i '/requires(contains(QT_CONFIG, accessibility))/d' src/controls/controls.pro src/dialogs/dialogs.pro src/extras/extras.pro src/widgets/widgets.pro
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) TRIPLE="aarch64-linux-android24"; BARE_TRIPLE="aarch64-linux-android" ;;
  arm) TRIPLE="armv7a-linux-androideabi24"; BARE_TRIPLE="armv7a-linux-androideabi" ;;
  x86_64) TRIPLE="x86_64-linux-android24"; BARE_TRIPLE="x86_64-linux-android" ;;
  i686) TRIPLE="i686-linux-android24"; BARE_TRIPLE="i686-linux-android" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
QMAKE_BIN="$PWD/.qmake-bin"
mkdir -p "$QMAKE_BIN"
printf '#!/bin/sh\\nexec "%s" "$@"\\n' "\${NDK_BIN}/\${TRIPLE}-clang" > "$QMAKE_BIN/\${BARE_TRIPLE}-clang"
printf '#!/bin/sh\\nexec "%s" "$@"\\n' "\${NDK_BIN}/\${TRIPLE}-clang++" > "$QMAKE_BIN/\${BARE_TRIPLE}-clang++"
chmod +x "$QMAKE_BIN/\${BARE_TRIPLE}-clang" "$QMAKE_BIN/\${BARE_TRIPLE}-clang++"
if [ "$BARE_TRIPLE" = "armv7a-linux-androideabi" ]; then
  cp "$QMAKE_BIN/\${BARE_TRIPLE}-clang" "$QMAKE_BIN/arm-linux-androideabi-clang"
  cp "$QMAKE_BIN/\${BARE_TRIPLE}-clang++" "$QMAKE_BIN/arm-linux-androideabi-clang++"
fi
export PATH="$QMAKE_BIN:\${PREFIX}/opt/qt/cross/bin:\${NDK_BIN}:\${PATH}"
export CC="\${NDK_BIN}/\${TRIPLE}-clang"
export CXX="\${NDK_BIN}/\${TRIPLE}-clang++"
"\${PREFIX}/opt/qt/cross/bin/qmake" qtquickcontrols.pro \\
  -spec "\${PREFIX}/lib/qt/mkspecs/termux-cross" \\
  "QMAKE_CC=\${CC}" \\
  "QMAKE_CXX=\${CXX}" \\
  "QMAKE_LINK=\${CXX}" \\
  "QMAKE_LINK_SHLIB=\${CXX}" \\
  "QMAKE_AR=\${NDK_BIN}/llvm-ar cqs" \\
  "QMAKE_NM=\${NDK_BIN}/llvm-nm -P" \\
  "QMAKE_OBJCOPY=\${NDK_BIN}/llvm-objcopy" \\
  "QMAKE_PKG_CONFIG=pkg-config" \\
  "QMAKE_STRIP=\${NDK_BIN}/llvm-strip" \\
  "PREFIX=\${PREFIX}"
`,
    make: `set -e
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
export PATH="$PWD/.qmake-bin:\${PREFIX}/opt/qt/cross/bin:\${NDK_BIN}:\${PATH}"
make -j4
`,
    install: `set -e
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
export PATH="$PWD/.qmake-bin:\${PREFIX}/opt/qt/cross/bin:\${NDK_BIN}:\${PATH}"
make INSTALL_ROOT="\${DESTDIR}" install
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  find "\${DESTDIR}\${PREFIX}/lib/qt/qml/QtQuick" -name '*.so' -exec termux-elf-cleaner {} + 2>/dev/null || true
fi
`,
    test: `set -e
QML_ROOT=""
if [ -n "\${DESTDIR}" ] && [ -d "\${DESTDIR}\${PREFIX}/lib/qt/qml/QtQuick" ]; then
  QML_ROOT="\${DESTDIR}\${PREFIX}/lib/qt/qml/QtQuick"
elif [ -d "\${PREFIX}/lib/qt/qml/QtQuick" ]; then
  QML_ROOT="\${PREFIX}/lib/qt/qml/QtQuick"
fi
if [ -z "$QML_ROOT" ]; then
  echo "Error: QtQuick QML directory not found" >&2
  exit 1
fi
for qmldir in Controls/qmldir Controls/Styles/qmldir Dialogs/qmldir; do
  if [ ! -f "$QML_ROOT/$qmldir" ]; then
    echo "Error: missing QML module file $QML_ROOT/$qmldir" >&2
    exit 1
  fi
done
HOST_ARCH="$(uname -m)"
EXPECTED_ARCH="\${TARGET_ARCH:-$HOST_ARCH}"
for plugin in Controls/libqtquickcontrolsplugin.so Dialogs/libdialogplugin.so; do
  PLUGIN_PATH="$QML_ROOT/$plugin"
  if [ ! -f "$PLUGIN_PATH" ]; then
    echo "Error: missing QML plugin $PLUGIN_PATH" >&2
    exit 1
  fi
  ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$PLUGIN_PATH" | awk -F: '/Machine:/ {print $2}')"
  if { { [ "$EXPECTED_ARCH" = "x86_64" ] || [ "$EXPECTED_ARCH" = "amd64" ]; } && echo "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
     { { [ "$EXPECTED_ARCH" = "aarch64" ] || [ "$EXPECTED_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; } || \\
     { { [ "$EXPECTED_ARCH" = "arm" ] || [ "$EXPECTED_ARCH" = "armv7l" ] || [ "$EXPECTED_ARCH" = "armhf" ]; } && echo "$ELF_MACHINE" | grep -qi "ARM"; } || \\
     { { [ "$EXPECTED_ARCH" = "i686" ] || [ "$EXPECTED_ARCH" = "x86" ] || [ "$EXPECTED_ARCH" = "i386" ]; } && echo "$ELF_MACHINE" | grep -qi "80386"; }; then
    true
  else
    echo "Error: ELF machine ($ELF_MACHINE) for $PLUGIN_PATH does not match expected architecture ($EXPECTED_ARCH)" >&2
    exit 1
  fi
done
`,
  },
});
