import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'utils',
  interface: 'cli',
  test: `set -e
BIN_PATH="$(command -v duplicity 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/duplicity" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/duplicity"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/duplicity" ]; then
  BIN_PATH="\${PREFIX}/bin/duplicity"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: duplicity executable not found" >&2
  exit 1
fi
SO_FILE="$(find "\${DESTDIR:-}\${PREFIX}/lib" -name '_librsync*.so' 2>/dev/null | head -n1 || true)"
if [ -n "$SO_FILE" ]; then
  env -u LD_LIBRARY_PATH readelf -h "$SO_FILE"
fi
`,
});
