import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  update_strategy: 'git_tag',
  test: `BIN_PATH=""
if [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/wizznic" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/wizznic"
elif [ -x "\${PREFIX}/bin/wizznic" ]; then
  BIN_PATH="\${PREFIX}/bin/wizznic"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: wizznic executable not found in staged package or PREFIX" >&2
  exit 1
fi
ELF_HDR="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH")"
echo "$ELF_HDR"
ELF_MACHINE="$(printf '%s\\
' "$ELF_HDR" | awk -F: '/Machine:/ {gsub(/^[ \\	]+|[ \\	]+$/, "", $2); print $2; exit}')"
HOST_ARCH="$(uname -m)"
if { [ "$HOST_ARCH" = "x86_64" ] && printf '%s' "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
   { { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && printf '%s' "$ELF_MACHINE" | grep -qi "AArch64"; }; then
  env -u LD_LIBRARY_PATH "$BIN_PATH" -h >/dev/null 2>&1 || true
fi
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
