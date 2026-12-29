import { defineRecipe } from '@core/types.ts';

export default defineRecipe({
  name: 'repoexe-gui',
  version: '1.0.0',
  revision: 2,
  arch: 'all',
  section: 'utils',
  interface: 'cli',
  deps: ['repoexe'],
  tags: ['role::metapackage', 'admin::package-management', 'works-with::software:package'],
  description:
    'RepoExe APT package repository configuration (gui)\n Enables the GUI suite (apt-gui/) via a drop-in Deb822 sources file with inline PGP verification.',
  license: 'MIT',
  homepage: 'https://github.com/OrgExe/RepoExe',
  maintainer: '@SjnExe',
  build_system: 'custom',
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  maintainer_scripts: {
    postinst: `#!/data/data/com.termux/files/usr/bin/sh
if [ -n "\${DPKG_MAINTSCRIPT_PACKAGE:-}" ] && command -v apt >/dev/null 2>&1; then
  echo "Downloading updated package list ..."
  apt update || true
fi
exit 0
`,
  },
  phases: {
    install: `mkdir -p "\${DESTDIR}\${PREFIX}/etc/apt/sources.list.d"

RECIPE_DIR="\${RECIPE_DIR:-pkg/repoexe-gui}"
REPO_ROOT="$(cd "\${RECIPE_DIR}/../.." 2>/dev/null && pwd || echo ".")"

GPG_KEY=""
if [ -f "\${REPO_ROOT}/scripts/repoexe.gpg" ]; then
  GPG_KEY="\${REPO_ROOT}/scripts/repoexe.gpg"
elif [ -f "../../scripts/repoexe.gpg" ]; then
  GPG_KEY="../../scripts/repoexe.gpg"
elif [ -f "scripts/repoexe.gpg" ]; then
  GPG_KEY="scripts/repoexe.gpg"
fi

cat << 'EOF' > "\${DESTDIR}\${PREFIX}/etc/apt/sources.list.d/repoexe-gui.sources"
Types: deb
URIs: https://github.com/OrgExe/RepoExe/releases/download/
Suites: apt-gui/
Signed-By:
EOF
if [ -n "$GPG_KEY" ] && [ -f "$GPG_KEY" ]; then
  sed 's/^[[:space:]]*$/./; s/^/ /' "$GPG_KEY" >> "\${DESTDIR}\${PREFIX}/etc/apt/sources.list.d/repoexe-gui.sources"
fi
`,
    test: `grep -q "^Suites: apt-gui/$" "\${PREFIX}/etc/apt/sources.list.d/repoexe-gui.sources"
grep -q "^Signed-By:$" "\${PREFIX}/etc/apt/sources.list.d/repoexe-gui.sources"
`,
  },
});
