import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'empire-lafe',
  version: '1.1',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'cli',
  tags: ['game::strategy', 'interface::commandline', 'role::program'],
  description:
    'Fast line-oriented client for the game Empire\n Latency Free Empire (lafe) is a fast readline-powered client for playing Empire.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/empire-lafe',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/e/empire-lafe/empire-lafe_{version}.orig.tar.gz',
  sha256: 'efb649294e4e4a37b91ebbc18fbe1a1d7ea2b84db1ad535db51be661aa309d1e',
  build_deps: ['readline', 'ncurses'],
  deps: ['readline', 'ncurses'],
  phases: {
    prepare: `sed -i 's/\\blog\\b/lafe_log/g' *.h *.c
sed -i 's/FNONBLOCK/O_NONBLOCK/g; s/(Function \\*)/(rl_hook_func_t *)/g' lafe.c
`,
    make: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
ARCH_SEL="\${TARGET_ARCH:-aarch64}"
unset TARGET_ARCH
case "\${ARCH_SEL}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
  i686) CLANG_PREFIX="i686-linux-android24" ;;
esac
CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
\${CC} \${CFLAGS} -O2 -fcommon -I. -I\${PREFIX}/include -c lafe.c alias.c history.c parse.c var.c game.c
\${CC} \${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -o lafe lafe.o alias.o history.o parse.o var.o game.o -lreadline -lncursesw
`,
    install: `set -e
install -Dm755 lafe "\${DESTDIR}\${PREFIX}/bin/lafe"
if [ -f lafe.6 ]; then
  install -Dm644 lafe.6 "\${DESTDIR}\${PREFIX}/share/man/man6/lafe.6"
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/lafe" 2>/dev/null || true
fi
`,
    test: elfTest('lafe'),
  },
});
