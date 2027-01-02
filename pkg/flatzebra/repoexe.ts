import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'libs',
  interface: 'gui',
  tags: ['uitoolkit::sdl', 'role::shared-lib'],
  test: `test -f "\${PREFIX}/lib/pkgconfig/flatzebra-0.2.pc" || test -f "\${DESTDIR}\${PREFIX}/lib/pkgconfig/flatzebra-0.2.pc"
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
