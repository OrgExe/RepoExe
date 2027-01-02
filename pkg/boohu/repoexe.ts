import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'tui',
  tags: ['game::rpg', 'interface::text-mode', 'role::program', 'implemented-in::go'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v boohu 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/boohu" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/boohu"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/boohu" ]; then
  BIN_PATH="\${PREFIX}/bin/boohu"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: boohu executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" || exit 1
HOST_ARCH="$(uname -m)"
ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" | awk -F: '/Machine:/ {print $2}')" || exit 1
if { [ "$HOST_ARCH" = "x86_64" ] && echo "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
   { { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; }; then
  OUT="$(env -u LD_LIBRARY_PATH "$BIN_PATH" -h 2>&1 || true)"
  echo "$OUT" | grep -qi "boohu"
fi
`,
});
