import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'cli',
  tags: ['game::board:chess', 'interface::commandline', 'role::program', 'implemented-in::c'],
  test: `BIN_PATH="$(command -v uci2wb 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/uci2wb" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/uci2wb"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/uci2wb" ]; then
  BIN_PATH="\${PREFIX}/bin/uci2wb"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: uci2wb executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
`,
});
