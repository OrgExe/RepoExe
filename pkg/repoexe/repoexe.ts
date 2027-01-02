import { defineExtras } from '@core/types.ts';

export const REPOEXE_VERSION = '1.0.1';

export default defineExtras({
  section: 'utils',
  interface: 'cli',
  tags: ['role::metapackage', 'admin::package-management', 'works-with::software:package'],
  maintainer_scripts: {
    postinst: `#!/data/data/com.termux/files/usr/bin/sh
if [ -n "\${DPKG_MAINTSCRIPT_PACKAGE:-}" ] && command -v apt >/dev/null 2>&1; then
  echo "Downloading updated package list ..."
  apt update || true
fi
exit 0
`,
  },
  test: `grep -q "^Suites: apt-main/$" "\${PREFIX}/etc/apt/sources.list.d/repoexe.sources"
grep -q "^Signed-By:$" "\${PREFIX}/etc/apt/sources.list.d/repoexe.sources"
`,
  resources: {
    zram: 0,
    swap: 0,
    free_space: true,
    tmpfs: 2,
  },
});
