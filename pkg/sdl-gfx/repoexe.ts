import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'libs',
  interface: 'gui',
  tags: ['uitoolkit::sdl', 'role::shared-lib'],
  test: `test -f "\${PREFIX}/include/SDL/SDL_gfxPrimitives.h" || test -f "\${DESTDIR}\${PREFIX}/include/SDL/SDL_gfxPrimitives.h"
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
