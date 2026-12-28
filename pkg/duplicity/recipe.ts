import { defineRecipe } from '@core/types.ts';

export default defineRecipe({
  name: 'duplicity',
  version: '3.2.2',
  section: 'utils',
  interface: 'cli',
  description: 'Encrypted bandwidth-efficient backup using the rsync algorithm',
  license: 'GPL-2.0-or-later',
  homepage: 'https://duplicity.gitlab.io/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  build_deps: ['librsync', 'python', 'python-pip'],
  deps: ['gnupg', 'librsync', 'python', 'python-pip'],
  suggests: ['lftp', 'ncftp', 'openssh', 'rsync'],
  source:
    'https://files.pythonhosted.org/packages/48/af/f7790e2222213629076c3dc608f8b1175939cdbe0b78cabb818ef1b6d99d/duplicity-{version}.tar.gz',
  sha256: '2ab85e429c72d2398f6b7627b8e2b99026bcd5c909749c15085fc569777a2861',
  phases: {
    prepare: `set -e
# Upstream requirements.txt lists all optional cloud backend SDKs
# (including gdata-python3 -> lxml) as mandatory dependencies.
# Keep only core runtime dependencies; users can pip-install extras as needed.
cat > requirements.txt <<EOF
fasteners>=0.19
httplib2
pysocks
requests
requests-oauthlib
EOF
`,
    install: `set -e
CROSSENV_DIR="\${TMPDIR:-/tmp}/duplicity-crossenv-\${TARGET_ARCH}"
rm -rf "\${CROSSENV_DIR}"
set -- "\${CROSSENV_DIR}"
# shellcheck disable=SC1091
. repoexe-setup-python-crossenv

build-pip install --no-input setuptools-gettext

export CC="\${CC_BIN}"
export LDSHARED="\${CC_BIN} -shared"
export CFLAGS="\${CFLAGS:-} -I\${PREFIX}/include"
export LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib"
export LIBRSYNC_DIR="\${PREFIX}"

cross-pip install --no-input --no-build-isolation --no-deps \\
  --root="\${DESTDIR}" --prefix="\${PREFIX}" .

rm -rf "\${CROSSENV_DIR}"
`,
    test: `set -e
BIN_PATH="$(command -v duplicity 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/duplicity" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/duplicity"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/duplicity" ]; then
  BIN_PATH="\${PREFIX}/bin/duplicity"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: duplicity executable not found" >&2
  exit 1
fi
SO_FILE="$(find "\${DESTDIR:-}\${PREFIX}/lib" -name '_librsync*.so' 2>/dev/null | head -n1 || true)"
if [ -n "$SO_FILE" ]; then
  env -u LD_LIBRARY_PATH readelf -h "$SO_FILE"
fi
`,
  },
});
