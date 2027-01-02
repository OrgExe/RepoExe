import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'tui',
  tags: ['game::arcade', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v phear 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/phear" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/phear"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/phear" ]; then
  BIN_PATH="\${PREFIX}/bin/phear"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: phear executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" || exit 1
HOST_ARCH="$(uname -m)"
ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" | awk -F: '/Machine:/ {print $2}')" || exit 1
if { [ "$HOST_ARCH" = "x86_64" ] && echo "$ELF_MACHINE" | grep -qi "X86-64"; } ||    { { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; }; then
  env -u LD_LIBRARY_PATH "$BIN_PATH" --version >/dev/null
fi
`,
});
