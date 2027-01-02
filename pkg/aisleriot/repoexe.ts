import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::card', 'uitoolkit::gtk', 'interface::x11', 'role::program'],
  resources: { zram: 0, swap: 0, tmpfs: 4 },
  test: `SOL_PATH=""
if [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/sol" ]; then
  SOL_PATH="\${DESTDIR}\${PREFIX}/bin/sol"
elif [ -x "\${PREFIX}/bin/sol" ]; then
  SOL_PATH="\${PREFIX}/bin/sol"
fi
if [ -z "$SOL_PATH" ]; then
  echo "Error: sol executable not found in staged package or PREFIX" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$SOL_PATH"
HOST_ARCH="$(uname -m)"
if { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && [ -e /system/bin/linker64 ]; then
  env -u LD_LIBRARY_PATH "$SOL_PATH" --help >/dev/null
fi
`,
});
