import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'geekcode',
  version: '1.7.3',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'cli',
  tags: ['interface::commandline', 'role::program'],
  description:
    'Program for generating geekcode\n Classic CLI utility that interactively generates and decodes Geek Code blocks.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/geekcode',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/g/geekcode/geekcode_{version}.orig.tar.gz',
  sha256: '39873fa52800f1d3e1acde07122973dddfbf8f0202cf036f5afd11a714cb74c9',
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
\${CC} \${CFLAGS} -O2 -fcommon -Wno-implicit-function-declaration -o geekcode gc_appearance.c gc_computers.c gc_entertainment.c gc_lifestyle.c gc_politics.c gc_type.c gc_consoleio.c gc_translate.c geekcode.c \${LDFLAGS}
`,
    install: `set -e
install -Dm755 geekcode "\${DESTDIR}\${PREFIX}/bin/geekcode"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/geekcode" 2>/dev/null || true
fi
`,
    test: elfTest('geekcode'),
  },
});
