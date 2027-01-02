import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'x11',
  interface: 'gui',
  tags: ['interface::x11', 'uitoolkit::qt', 'role::program', 'x11::window-manager'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v kwin_wayland 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/kwin_wayland" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/kwin_wayland"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/kwin_wayland" ]; then
  BIN_PATH="\${PREFIX}/bin/kwin_wayland"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: kwin_wayland executable not found" >&2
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
fi`,
});
