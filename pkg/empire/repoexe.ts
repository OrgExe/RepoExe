import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'tui',
  tags: ['game::strategy', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v vms-empire 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/vms-empire" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/vms-empire"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/vms-empire" ]; then
  BIN_PATH="\${PREFIX}/bin/vms-empire"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: vms-empire executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
`,
});
