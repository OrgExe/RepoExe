import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'toga2',
  version: '3.0.0.1SE1',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'cli',
  tags: ['game::board:chess', 'interface::commandline', 'role::program'],
  description:
    'UCI chess engine derived from Fruit\n Toga II is a strong open-source UCI chess engine derived from Fruit.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/toga2',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/t/toga2/toga2_{version}.orig.tar.gz',
  sha256: 'c66132c2ba7d5450298740d68204306125722d84f347d5c1a92af3c729bc488a',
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
CXX="\${NDK_BIN}/\${CLANG_PREFIX}-clang++"
make -C src -j4 toga2 \\
  CXX="\${CXX}" \\
  CXXFLAGS="\${CXXFLAGS} -O3 -fno-exceptions -fno-rtti -fstrict-aliasing -Wno-deprecated-register" \\
  LDFLAGS="\${LDFLAGS} -lm -ldl"
`,
    install: `set -e
install -Dm755 src/toga2 "\${DESTDIR}\${PREFIX}/bin/toga2"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/toga2" 2>/dev/null || true
fi
`,
    test: elfTest('toga2'),
  },
});
