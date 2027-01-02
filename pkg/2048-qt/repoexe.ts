import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::qt', 'interface::x11', 'role::program'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v 2048-qt 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/2048-qt" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/2048-qt"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/2048-qt" ]; then
  BIN_PATH="\${PREFIX}/bin/2048-qt"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: 2048-qt executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
HOST_ARCH="$(uname -m)"
EXPECTED_ARCH="\${TARGET_ARCH:-$HOST_ARCH}"
ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" | awk -F: '/Machine:/ {print $2}')"
if { { [ "$EXPECTED_ARCH" = "x86_64" ] || [ "$EXPECTED_ARCH" = "amd64" ]; } && echo "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
   { { [ "$EXPECTED_ARCH" = "aarch64" ] || [ "$EXPECTED_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; } || \\
   { { [ "$EXPECTED_ARCH" = "arm" ] || [ "$EXPECTED_ARCH" = "armv7l" ] || [ "$EXPECTED_ARCH" = "armhf" ]; } && echo "$ELF_MACHINE" | grep -qi "ARM"; } || \\
   { { [ "$EXPECTED_ARCH" = "i686" ] || [ "$EXPECTED_ARCH" = "x86" ] || [ "$EXPECTED_ARCH" = "i386" ]; } && echo "$ELF_MACHINE" | grep -qi "80386"; }; then
  true
else
  echo "Error: ELF machine ($ELF_MACHINE) does not match expected architecture ($EXPECTED_ARCH)" >&2
  exit 1
fi
if { [ "$HOST_ARCH" = "x86_64" ] && echo "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
   { [ "$HOST_ARCH" = "aarch64" ] && echo "$ELF_MACHINE" | grep -qi "AArch64"; } || \\
   { [ "$HOST_ARCH" = "armv7l" ] && echo "$ELF_MACHINE" | grep -qi "ARM"; } || \\
   { [ "$HOST_ARCH" = "i686" ] && echo "$ELF_MACHINE" | grep -qi "80386"; }; then
if [ -e "\${PREFIX}/lib/libQt5Widgets.so.5" ] || [ -e "\${PREFIX}/lib/libQt5Widgets.so" ]; then
  LOG_FILE="$(mktemp)"
  trap 'rm -f "$LOG_FILE"' EXIT
  set +e
  timeout 3 env QT_QPA_PLATFORM=offscreen QMLSCENE_DEVICE=softwarecontext LD_LIBRARY_PATH="\${PREFIX}/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$BIN_PATH" >"$LOG_FILE" 2>&1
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
fi`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
