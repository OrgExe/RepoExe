import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::board', 'uitoolkit::gtk', 'interface::x11', 'role::program'],
  update_strategy: 'github_release',
  test: `BIN_PATH=""
if [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/gnome-mastermind" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/gnome-mastermind"
elif [ -x "\${PREFIX}/bin/gnome-mastermind" ]; then
  BIN_PATH="\${PREFIX}/bin/gnome-mastermind"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: gnome-mastermind executable not found in staged package or PREFIX" >&2
  exit 1
fi
READELF_OUT="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH")"
echo "$READELF_OUT"
HOST_ARCH="$(uname -m)"
ELF_MACHINE="$(printf '%s\\
' "$READELF_OUT" | awk -F: '/Machine:/ {gsub(/^[ \\	]+|[ \\	]+$/, "", $2); print $2}')"
if { [ "$HOST_ARCH" = "x86_64" ] && [ "$ELF_MACHINE" = "Advanced Micro Devices X86-64" ] && [ -e /system/bin/linker64 ]; } || \\
   { { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && [ "$ELF_MACHINE" = "AArch64" ] && [ -e /system/bin/linker64 ]; }; then
  env -u LD_LIBRARY_PATH "$BIN_PATH" --help >/dev/null
fi
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
