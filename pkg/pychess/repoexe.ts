import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::board', 'uitoolkit::gtk', 'interface::x11', 'role::program'],
  test: `PYCHESS_BIN=""
if [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/pychess" ]; then
  PYCHESS_BIN="\${DESTDIR}\${PREFIX}/bin/pychess"
  APP_ROOT="\${DESTDIR}\${PREFIX}/share/pychess"
elif [ -x "\${PREFIX}/bin/pychess" ]; then
  PYCHESS_BIN="\${PREFIX}/bin/pychess"
  APP_ROOT="\${PREFIX}/share/pychess"
fi
if [ -z "$PYCHESS_BIN" ]; then
  echo "Error: pychess executable not found" >&2
  exit 1
fi
PYTHONPATH="\${APP_ROOT}/lib:\${APP_ROOT}/vendor" python3 -c "import pychess, pexpect, ptyprocess, sqlalchemy, typing_extensions, websockets; print(pychess.VERSION)"
if python3 -c "import cairo, gi, psutil" 2>/dev/null; then
  "$PYCHESS_BIN" --version
fi
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 4,
  },
});
