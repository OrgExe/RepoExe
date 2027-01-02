import { defineRecipe } from '@core/types.ts';

export default defineRecipe({
  name: 'hmm',
  version: '3.1.0',
  arch: ['aarch64', 'x86_64'],
  section: 'devel',
  interface: 'cli',
  description: 'Haxe Module Manager - local haxelib installation helper',
  license: 'MIT',
  homepage: 'https://github.com/andywhite37/hmm',
  maintainer: '@SjnExe',
  build_system: 'custom',
  deps: ['git', 'haxe', 'neko'],
  resources: { zram: 0, swap: 0, tmpfs: 1 },
  source: 'https://github.com/andywhite37/hmm/archive/refs/tags/{version}.tar.gz',
  sha256: '7b04d2f86db5a1c4c4367ba370424f94fc8e9ef60435e358ab68e7f02dc4d81d',
  phases: {
    configure: ':',
    make: ':',
    install: `set -e
install -Dm644 run.n "\${DESTDIR}\${PREFIX}/share/hmm/run.n"
install -Dm644 haxelib.json "\${DESTDIR}\${PREFIX}/share/hmm/haxelib.json"
install -Dm644 LICENSE "\${DESTDIR}\${PREFIX}/share/doc/hmm/LICENSE"
mkdir -p "\${DESTDIR}\${PREFIX}/bin"
{
  printf '#!%s/bin/sh\\n' "\${PREFIX}"
  printf '_cwd="$(pwd)"\\n'
  printf 'cd "%s/share/hmm" || exit 1\\n' "\${PREFIX}"
  printf 'exec "%s/bin/neko" "%s/share/hmm/run.n" "$@" "\${_cwd}"\\n' "\${PREFIX}" "\${PREFIX}"
} > "\${DESTDIR}\${PREFIX}/bin/hmm"
chmod 755 "\${DESTDIR}\${PREFIX}/bin/hmm"
`,
    test: `set -e
BIN_PATH="\${PREFIX}/bin/hmm"
test -x "$BIN_PATH"
test -s "\${PREFIX}/share/hmm/run.n"
test -s "\${PREFIX}/share/hmm/haxelib.json"
grep -q 'share/hmm/run.n' "$BIN_PATH"
if [ -x "\${PREFIX}/bin/neko" ]; then
  "$BIN_PATH" version | grep -q "3.1.0"
fi
`,
  },
});
