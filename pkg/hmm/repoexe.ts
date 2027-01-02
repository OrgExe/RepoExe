import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'devel',
  interface: 'cli',
  test: `set -e
BIN_PATH="\${PREFIX}/bin/hmm"
test -x "$BIN_PATH"
test -s "\${PREFIX}/share/hmm/run.n"
test -s "\${PREFIX}/share/hmm/haxelib.json"
grep -q 'share/hmm/run.n' "$BIN_PATH"
if [ -x "\${PREFIX}/bin/neko" ]; then
  "$BIN_PATH" version | grep -q "3.1.0"
fi
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 1,
  },
});
