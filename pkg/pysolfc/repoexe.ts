import { defineExtras } from '@core/types.ts';

export default defineExtras({
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::card', 'uitoolkit::tk', 'interface::x11', 'role::program'],
  test: `PYSOL_BIN=""
if [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/pysol" ]; then
  PYSOL_BIN="\${DESTDIR}\${PREFIX}/bin/pysol"
  APP_ROOT="\${DESTDIR}\${PREFIX}/share/PySolFC"
elif [ -x "\${PREFIX}/bin/pysol" ]; then
  PYSOL_BIN="\${PREFIX}/bin/pysol"
  APP_ROOT="\${PREFIX}/share/PySolFC"
fi
if [ -z "$PYSOL_BIN" ]; then
  echo "Error: pysol executable not found" >&2
  exit 1
fi
"$PYSOL_BIN" --version
test -f "\${APP_ROOT}/data/html/license.html"
ls -d "\${APP_ROOT}"/data/cardset-* >/dev/null 2>&1
PYTHONPATH="\${APP_ROOT}:\${APP_ROOT}/vendor" python3 -c "import attr, configobj, pysol_cards, pysollib.settings"
if python3 -c "import tkinter, PIL" 2>/dev/null; then
  PYTHONPATH="\${APP_ROOT}:\${APP_ROOT}/vendor" python3 -c "import tkinter, PIL, pysollib"
fi
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 4,
  },
});
