import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'cli',
  tags: ['game::board:chess', 'interface::commandline', 'role::program', 'implemented-in::c'],
  test: `for bin in fairymax shamax maxqi; do
  BIN_PATH="$(command -v "$bin" 2>/dev/null || true)"
  if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/$bin" ]; then
    BIN_PATH="\${DESTDIR}\${PREFIX}/bin/$bin"
  elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/$bin" ]; then
    BIN_PATH="\${PREFIX}/bin/$bin"
  fi
  if [ -z "$BIN_PATH" ]; then
    echo "Error: $bin executable not found" >&2
    exit 1
  fi
  env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" || exit 1
done
`,
});
