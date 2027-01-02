import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'cli',
  tags: ['game::board:chess', 'interface::commandline', 'role::program', 'implemented-in::c'],
  test: `BIN_PATH="$(command -v pgn-extract 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/pgn-extract" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/pgn-extract"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/pgn-extract" ]; then
  BIN_PATH="\${PREFIX}/bin/pgn-extract"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: pgn-extract executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
HOST_ARCH="$(uname -m)"
ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" | awk -F: '/Machine:/ {print $2}')"
if { [ "$HOST_ARCH" = "x86_64" ] && echo "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
   { { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; }; then
  OUT="$(env -u LD_LIBRARY_PATH "$BIN_PATH" --help 2>&1 || true)"
  echo "$OUT" | grep -qi "pgn-extract"
fi
`,
});
