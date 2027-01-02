import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'tui',
  tags: ['game::arcade', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  test: `BIN_PATH="$(command -v bombardier 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/bombardier" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/bombardier"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/bombardier" ]; then
  BIN_PATH="\${PREFIX}/bin/bombardier"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: bombardier executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
`,
});
