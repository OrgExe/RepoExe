import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'cli',
  tags: ['game::toys', 'interface::commandline', 'role::program', 'implemented-in::c'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v qstat 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/qstat" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/qstat"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/qstat" ]; then
  BIN_PATH="\${PREFIX}/bin/qstat"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: qstat executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
HOST_ARCH="$(uname -m)"
ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" | awk -F: '/Machine:/ {print $2}')"
if { [ "$HOST_ARCH" = "x86_64" ] && echo "$ELF_MACHINE" | grep -qi "X86-64"; } ||    { { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; }; then
  env -u LD_LIBRARY_PATH "$BIN_PATH" --help >/dev/null 2>&1
fi
`,
});
