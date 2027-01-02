import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'libs',
  interface: 'gui',
  tags: ['uitoolkit::xlib', 'role::shared-lib'],
  test: `test -f "\${PREFIX}/include/KXL.h" || test -f "\${DESTDIR}\${PREFIX}/include/KXL.h"
test -f "\${PREFIX}/lib/libKXL.so" || test -f "\${DESTDIR}\${PREFIX}/lib/libKXL.so"
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
