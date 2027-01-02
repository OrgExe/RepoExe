import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'libs',
  interface: 'gui',
  tags: ['role::shared-lib', 'uitoolkit::gtk'],
  test: `LIB_PATH=""
for f in "\${DESTDIR}\${PREFIX}/lib/libgnome-games-support"*.so "\${PREFIX}/lib/libgnome-games-support"*.so; do
  if [ -e "$f" ]; then
    LIB_PATH="$f"
    break
  fi
done
if [ -z "$LIB_PATH" ]; then
  echo "Error: libgnome-games-support shared library not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$LIB_PATH"
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
