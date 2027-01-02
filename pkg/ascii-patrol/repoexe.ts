import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'interface::x11', 'role::program'],
  update_strategy: 'git_tag',
  test: `BIN_PATH=""
if [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/asciipat" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/asciipat"
elif [ -x "\${PREFIX}/bin/asciipat" ]; then
  BIN_PATH="\${PREFIX}/bin/asciipat"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: asciipat executable not found in staged package or PREFIX" >&2
  exit 1
fi
ELF_HDR="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH")"
echo "$ELF_HDR"
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
