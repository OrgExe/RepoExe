import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'unison',
  version: '2.54.0',
  revision: 1,
  arch: ['aarch64', 'x86_64'],
  section: 'net',
  interface: 'cli',
  description: 'A file-synchronization tool for Unix and Windows',
  license: 'GPL-3.0-or-later',
  homepage: 'https://www.cis.upenn.edu/~bcpierce/unison/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  suggests: ['openssh'],
  source: 'https://github.com/bcpierce00/unison/archive/refs/tags/v{version}.tar.gz',
  sha256: '0f14154611a2dfebb8c229be85ceda29a750eace4fb75d06e0d43fe5b58a6e87',
  phases: {
    configure: `set -e
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/unison-hostbuild-\${TARGET_ARCH}"
rm -rf "\${HOSTBUILD_DIR}"
mkdir -p "\${HOSTBUILD_DIR}/compat-lib"

. "\${REPO_ROOT:-.}/scripts/setup/ocaml.sh"
repoexe_setup_ocaml "\${HOSTBUILD_DIR}" "\${TARGET_ARCH:-aarch64}"

printf 'INPUT(-lc)\\n' > "\${HOSTBUILD_DIR}/compat-lib/libutil.so"
printf 'INPUT(-lc)\\n' > "\${HOSTBUILD_DIR}/compat-lib/libutil.a"
for tool in ocamlc ocamlopt; do
  cat > "\${HOSTBUILD_DIR}/cross-bin/\${tool}" <<EOF
#!/bin/sh
OCAMLLIB="\${HOSTBUILD_DIR}/cross-lib" exec "\${HOSTBUILD_DIR}/cross-bin/\${tool}.opt" -ccopt "-L\${HOSTBUILD_DIR}/compat-lib" "\\$@"
EOF
  chmod 755 "\${HOSTBUILD_DIR}/cross-bin/\${tool}"
done
`,
    make: `set -e
NPROC="$(nproc)"
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/unison-hostbuild-\${TARGET_ARCH}"
export PATH="\${HOSTBUILD_DIR}/cross-bin:\${HOSTBUILD_DIR}/host-ocaml/bin:\${PATH}"
export OCAMLC="\${HOSTBUILD_DIR}/cross-bin/ocamlc"
export OCAMLOPT="\${HOSTBUILD_DIR}/cross-bin/ocamlopt"
make -C src NATIVE=true tui fsmonitor -j"\${NPROC}"
`,
    install: `set -e
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/unison-hostbuild-\${TARGET_ARCH}"
install -Dm755 src/unison "\${DESTDIR}\${PREFIX}/bin/unison"
install -Dm755 src/unison-fsmonitor "\${DESTDIR}\${PREFIX}/bin/unison-fsmonitor"
rm -rf "\${HOSTBUILD_DIR}"
`,
    test: elfTest('unison'),
  },
});
