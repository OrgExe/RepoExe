import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'cli',
  tags: ['game::puzzle', 'interface::commandline', 'role::program', 'implemented-in::c'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v wordplay 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/wordplay" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/wordplay"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/wordplay" ]; then
  BIN_PATH="\${PREFIX}/bin/wordplay"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: wordplay executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
`,
});
