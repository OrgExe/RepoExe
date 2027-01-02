import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'tui',
  tags: ['game::arcade', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v pacvim 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/pacvim" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/pacvim"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/pacvim" ]; then
  BIN_PATH="\${PREFIX}/bin/pacvim"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: pacvim executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
`,
});
