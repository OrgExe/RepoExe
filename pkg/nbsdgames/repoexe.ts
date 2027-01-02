import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'tui',
  tags: [
    'game::arcade',
    'game::puzzle',
    'interface::text-mode',
    'uitoolkit::ncurses',
    'role::program',
  ],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v nbsdgames 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/nbsdgames" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/nbsdgames"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/nbsdgames" ]; then
  BIN_PATH="\${PREFIX}/bin/nbsdgames"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: nbsdgames executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
`,
});
