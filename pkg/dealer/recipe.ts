import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'dealer',
  version: '20211121+ds',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'cli',
  tags: ['game::card', 'interface::commandline', 'role::program'],
  description:
    'Bridge hand generator\n Generates random bridge hands matching user-defined constraints for practice and simulation.',
  license: 'public-domain',
  homepage: 'https://tracker.debian.org/pkg/dealer',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/d/dealer/dealer_{version}.orig.tar.xz',
  sha256: '8fae9755a3f6fdc39578a1113a3a51f5aedf1f025e900b9380a37261219300b7',
  phases: {
    prepare: `sed -i 's/__srandom/srandom/g; s/__random/random/g' *.c *.h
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
\${CC} \${CFLAGS} -O2 -I. -DNDEBUG -fcommon -std=gnu89 -Wno-implicit-function-declaration -Wno-implicit-int -o dealer dealer.c defs.c pbn.c c4.c pointcount.c rand.c srand.c \${LDFLAGS}
`,
    install: `set -e
install -Dm755 dealer "\${DESTDIR}\${PREFIX}/bin/dealer"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/dealer" 2>/dev/null || true
fi
`,
    test: elfTest('dealer'),
  },
});
