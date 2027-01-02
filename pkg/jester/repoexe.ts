import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::board', 'interface::x11', 'x11::application', 'role::program'],
  test: `BIN_PATH="$(command -v jester 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/jester" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/jester"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/jester" ]; then
  BIN_PATH="\${PREFIX}/bin/jester"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: jester executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
`,
});
