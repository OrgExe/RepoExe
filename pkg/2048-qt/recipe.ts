import { defineRecipe } from '@core/types.ts';

export default defineRecipe({
  name: '2048-qt',
  version: '0.1.6',
  revision: 3,
  auto_update: true,
  update_strategy: 'git_tag',
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::qt', 'interface::x11', 'role::program'],
  description:
    '2048 puzzle game implemented in Qt\n 2048-Qt is a cross-platform implementation of the popular 2048 sliding block puzzle\n game using Qt5 and QML/QtQuick.',
  license: 'MIT',
  homepage: 'https://github.com/xiaoyong/2048-Qt',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://github.com/xiaoyong/2048-Qt.git#v{version}',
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
"\${PREFIX}/opt/qt/cross/bin/qmake" 2048-qt.pro \\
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

# Fetch private QtQuick Controls 1 / Dialogs bundle (avoids conflicting with TUR qt5-qtquickcontrols)
QQC_VER="5.15.18"
QQC_SHA256="78b05bfac92bef099209aa56fdf4ca4558172583752f6736450fc0368bde01df"
QQC_TAR="$PWD/.qqc-\${QQC_VER}.tar.xz"
QQC_DIR="$PWD/.qqc-src"
rm -rf "$QQC_DIR" "$QQC_TAR"
curl -fsSL "https://download.qt.io/archive/qt/5.15/\${QQC_VER}/submodules/qtquickcontrols-everywhere-opensource-src-\${QQC_VER}.tar.xz" -o "$QQC_TAR"
echo "\${QQC_SHA256}  \${QQC_TAR}" | sha256sum -c -
mkdir -p "$QQC_DIR"
tar -xf "$QQC_TAR" -C "$QQC_DIR"
rm -f "$QQC_TAR"
QQC_SRC="$QQC_DIR/qtquickcontrols-everywhere-src-\${QQC_VER}"
# Termux qt5-qtbase is currently built with -no-accessibility (termux/termux-packages#34631).
# Drop the qmake guard and strip Accessible.* bindings BEFORE make so qmlcachegen compiles
# clean .qmlc bytecode matching Termux's qt5-qtbase.
sed -i '/requires(contains(QT_CONFIG, accessibility))/d' \\
  "$QQC_SRC/src/controls/controls.pro" \\
  "$QQC_SRC/src/dialogs/dialogs.pro" \\
  "$QQC_SRC/src/extras/extras.pro" \\
  "$QQC_SRC/src/widgets/widgets.pro"
python3 - "$QQC_SRC/src" <<'PY'
import glob, os, re, sys

root = sys.argv[1]
for path in glob.glob(os.path.join(root, '**', '*.qml'), recursive=True):
    with open(path, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    out = []
    i = 0
    changed = False
    while i < len(lines):
        line = lines[i]
        m = re.match(r'^(\\s*)Accessible\\.[A-Za-z0-9_]+\\s*:(.*)$', line)
        if m:
            changed = True
            rhs = m.group(2)
            depth = rhs.count('{') - rhs.count('}')
            i += 1
            while depth > 0 and i < len(lines):
                depth += lines[i].count('{') - lines[i].count('}')
                i += 1
            if rhs.rstrip().endswith('?') and i < len(lines):
                i += 1
            continue
        out.append(line)
        i += 1
    if changed:
        with open(path, 'w', encoding='utf-8') as f:
            f.writelines(out)
PY
(
  cd "$QQC_SRC"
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
)
`,
    make: `set -e
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
export PATH="$PWD/.qmake-bin:\${PREFIX}/opt/qt/cross/bin:\${NDK_BIN}:\${PATH}"
make -j4
make -C "$PWD/.qqc-src/qtquickcontrols-everywhere-src-5.15.18" -j4
`,
    install: `set -e
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
export PATH="$PWD/.qmake-bin:\${PREFIX}/opt/qt/cross/bin:\${NDK_BIN}:\${PATH}"
install -Dm755 2048-qt "\${DESTDIR}\${PREFIX}/libexec/2048-qt"

QQC_STAGE="$PWD/.qqc-stage"
rm -rf "$QQC_STAGE"
make -C "$PWD/.qqc-src/qtquickcontrols-everywhere-src-5.15.18" INSTALL_ROOT="$QQC_STAGE" install
mkdir -p "\${DESTDIR}\${PREFIX}/share/2048-qt/qml"
cp -a "$QQC_STAGE\${PREFIX}/lib/qt/qml/QtQuick" "\${DESTDIR}\${PREFIX}/share/2048-qt/qml/"

if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/libexec/2048-qt" 2>/dev/null || true
  find "\${DESTDIR}\${PREFIX}/share/2048-qt/qml/QtQuick" -name '*.so' -exec termux-elf-cleaner {} + 2>/dev/null || true
fi

mkdir -p "\${DESTDIR}\${PREFIX}/bin"
cat > "\${DESTDIR}\${PREFIX}/bin/2048-qt" <<'EOF'
#!/bin/sh
SELF_DIR="$(cd "$(dirname "$0")" && pwd)"
PKG_PREFIX="$(dirname "$SELF_DIR")"
export QML2_IMPORT_PATH="\${PKG_PREFIX}/share/2048-qt/qml\${QML2_IMPORT_PATH:+:$QML2_IMPORT_PATH}"
exec "\${PKG_PREFIX}/libexec/2048-qt" "$@"
EOF
chmod 755 "\${DESTDIR}\${PREFIX}/bin/2048-qt"
`,
    test: `set -e
WRAPPER_PATH="$(command -v 2048-qt 2>/dev/null || true)"
if [ -z "$WRAPPER_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/2048-qt" ]; then
  WRAPPER_PATH="\${DESTDIR}\${PREFIX}/bin/2048-qt"
elif [ -z "$WRAPPER_PATH" ] && [ -x "\${PREFIX}/bin/2048-qt" ]; then
  WRAPPER_PATH="\${PREFIX}/bin/2048-qt"
fi
if [ -z "$WRAPPER_PATH" ]; then
  echo "Error: 2048-qt wrapper not found" >&2
  exit 1
fi
ROOT_PREFIX="$(dirname "$(dirname "$WRAPPER_PATH")")"
BIN_PATH="$ROOT_PREFIX/libexec/2048-qt"
QML_ROOT="$ROOT_PREFIX/share/2048-qt/qml/QtQuick"
if [ ! -x "$BIN_PATH" ]; then
  echo "Error: 2048-qt binary missing at $BIN_PATH" >&2
  exit 1
fi
for qmldir in Controls/qmldir Controls/Styles/qmldir Dialogs/qmldir; do
  if [ ! -f "$QML_ROOT/$qmldir" ]; then
    echo "Error: missing private QML module file $QML_ROOT/$qmldir" >&2
    exit 1
  fi
done
HOST_ARCH="$(uname -m)"
EXPECTED_ARCH="\${TARGET_ARCH:-$HOST_ARCH}"
check_arch() {
  target="$1"
  if [ ! -f "$target" ]; then
    echo "Error: missing ELF file $target" >&2
    exit 1
  fi
  ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$target" | awk -F: '/Machine:/ {print $2}')"
  if { { [ "$EXPECTED_ARCH" = "x86_64" ] || [ "$EXPECTED_ARCH" = "amd64" ]; } && echo "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
     { { [ "$EXPECTED_ARCH" = "aarch64" ] || [ "$EXPECTED_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; } || \\
     { { [ "$EXPECTED_ARCH" = "arm" ] || [ "$EXPECTED_ARCH" = "armv7l" ] || [ "$EXPECTED_ARCH" = "armhf" ]; } && echo "$ELF_MACHINE" | grep -qi "ARM"; } || \\
     { { [ "$EXPECTED_ARCH" = "i686" ] || [ "$EXPECTED_ARCH" = "x86" ] || [ "$EXPECTED_ARCH" = "i386" ]; } && echo "$ELF_MACHINE" | grep -qi "80386"; }; then
    true
  else
    echo "Error: ELF machine ($ELF_MACHINE) for $target does not match expected architecture ($EXPECTED_ARCH)" >&2
    exit 1
  fi
}
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
check_arch "$BIN_PATH"
check_arch "$QML_ROOT/Controls/libqtquickcontrolsplugin.so"
check_arch "$QML_ROOT/Dialogs/libdialogplugin.so"
ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" | awk -F: '/Machine:/ {print $2}')"
if { [ "$HOST_ARCH" = "x86_64" ] && echo "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
   { [ "$HOST_ARCH" = "aarch64" ] && echo "$ELF_MACHINE" | grep -qi "AArch64"; } || \\
   { [ "$HOST_ARCH" = "armv7l" ] && echo "$ELF_MACHINE" | grep -qi "ARM"; } || \\
   { [ "$HOST_ARCH" = "i686" ] && echo "$ELF_MACHINE" | grep -qi "80386"; }; then
  if [ -e "\${PREFIX}/lib/libQt5Widgets.so.5" ] || [ -e "\${PREFIX}/lib/libQt5Widgets.so" ]; then
    LOG_FILE="$(mktemp)"
    trap 'rm -f "$LOG_FILE"' EXIT
    set +e
    timeout 3 env QT_QPA_PLATFORM=offscreen QMLSCENE_DEVICE=softwarecontext LD_LIBRARY_PATH="\${PREFIX}/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$WRAPPER_PATH" >"$LOG_FILE" 2>&1
    rc=$?
    set -e
    if [ "$rc" -ne 0 ] && [ "$rc" -ne 124 ]; then
      cat "$LOG_FILE" >&2
      exit "$rc"
    fi
    if grep -qE 'QQmlApplicationEngine failed to load|module ".*" is not installed|Could not load the Qt platform plugin|Non-existent attached object|error while loading shared libraries' "$LOG_FILE"; then
      echo "Error: 2048-qt reported runtime load errors:" >&2
      cat "$LOG_FILE" >&2
      exit 1
    fi
    rm -f "$LOG_FILE"
    trap - EXIT
  fi
fi
`,
  },
});
