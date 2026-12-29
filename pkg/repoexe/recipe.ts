import { defineRecipe } from '@core/types.ts';

export const REPOEXE_VERSION = '1.0.0';

export default defineRecipe({
  name: 'repoexe',
  version: REPOEXE_VERSION,
  revision: 9,
  arch: 'all',
  section: 'utils',
  interface: 'cli',
  tags: ['role::metapackage', 'admin::package-management', 'works-with::software:package'],
  description:
    'RepoExe APT package repository configuration (main)\n Configures Deb822 sources for the main RepoExe APT suite (apt-main/) with inline PGP verification. Install repoexe-gui to enable GUI packages.',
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

RECIPE_DIR="\${RECIPE_DIR:-pkg/repoexe}"
REPO_ROOT="$(cd "\${RECIPE_DIR}/../.." 2>/dev/null && pwd || echo ".")"

GPG_KEY=""
if [ -f "\${REPO_ROOT}/scripts/repoexe.gpg" ]; then
  GPG_KEY="\${REPO_ROOT}/scripts/repoexe.gpg"
elif [ -f "../../scripts/repoexe.gpg" ]; then
  GPG_KEY="../../scripts/repoexe.gpg"
elif [ -f "scripts/repoexe.gpg" ]; then
  GPG_KEY="scripts/repoexe.gpg"
fi

cat << 'EOF' > "\${DESTDIR}\${PREFIX}/etc/apt/sources.list.d/repoexe.sources"
Types: deb
URIs: https://github.com/OrgExe/RepoExe/releases/download/
Suites: apt-main/
Signed-By:
EOF
if [ -n "$GPG_KEY" ] && [ -f "$GPG_KEY" ]; then
  sed 's/^[[:space:]]*$/./; s/^/ /' "$GPG_KEY" >> "\${DESTDIR}\${PREFIX}/etc/apt/sources.list.d/repoexe.sources"
fi
`,
    test: `grep -q "^Suites: apt-main/$" "\${PREFIX}/etc/apt/sources.list.d/repoexe.sources"
grep -q "^Signed-By:$" "\${PREFIX}/etc/apt/sources.list.d/repoexe.sources"
`,
  },
});
