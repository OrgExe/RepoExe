import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'cookietool',
  version: '2.5',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'cli',
  tags: ['interface::commandline', 'role::program'],
  description:
    'Team of programs to help you maintain your fortune database\n Includes cookietool, cdbsplit, and cdbdiff for managing fortune cookie databases.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/cookietool',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/c/cookietool/cookietool_{version}.orig.tar.gz',
  sha256: '4406546da2f54ba69dbfe28e3f0a05c3a5e575c4143a2143ff1f2488ec0c0878',
  phases: {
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
\${CC} \${CFLAGS} -O2 -Wall -Wno-implicit-function-declaration -include stdlib.h -o cookietool cookietool.c strstuff.c compress.c cookio.c \${LDFLAGS}
\${CC} \${CFLAGS} -O2 -Wall -Wno-implicit-function-declaration -include stdlib.h -o cdbsplit cdbsplit.c strstuff.c cookio.c \${LDFLAGS}
\${CC} \${CFLAGS} -O2 -Wall -Wno-implicit-function-declaration -include stdlib.h -o cdbdiff cdbdiff.c strstuff.c compress.c cookio.c \${LDFLAGS}
`,
    install: `set -e
install -Dm755 cookietool "\${DESTDIR}\${PREFIX}/bin/cookietool"
install -Dm755 cdbsplit "\${DESTDIR}\${PREFIX}/bin/cdbsplit"
install -Dm755 cdbdiff "\${DESTDIR}\${PREFIX}/bin/cdbdiff"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/cookietool" "\${DESTDIR}\${PREFIX}/bin/cdbsplit" "\${DESTDIR}\${PREFIX}/bin/cdbdiff" 2>/dev/null || true
fi
`,
    test: elfTest('cookietool'),
  },
});
