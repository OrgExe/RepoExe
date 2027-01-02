import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  test: `BIN_PATH="$(command -v alienblaster.bin 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/alienblaster.bin" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/alienblaster.bin"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/alienblaster.bin" ]; then
  BIN_PATH="\${PREFIX}/bin/alienblaster.bin"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: alienblaster.bin executable not found" >&2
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
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
