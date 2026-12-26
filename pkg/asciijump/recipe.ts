import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'asciijump',
  version: '1.0.2.beta',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'tui',
  tags: ['game::arcade', 'interface::text-mode', 'role::program'],
  description:
    'Small and funny ASCII art ski jumping game\n Terminal ski jumping game built with S-Lang supporting training, World Cup, and network play.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/asciijump',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/a/asciijump/asciijump_{version}.orig.tar.gz',
  sha256: 'cce73c5c8cb12f5bb1e33051237784b85c25a6f6518098465d3de68bbff7e952',
  build_deps: ['slang'],
  deps: ['slang'],
  phases: {
    prepare: `sed -i '/ctags/d' Makefile.in
`,
    configure: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
esac
export CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
export CFLAGS="\${CFLAGS} -O2 -fcommon -Wno-implicit-function-declaration -I\${PREFIX}/include"
export LDFLAGS="\${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"
./configure --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin"
`,
    make: `make -j4
`,
    install: `set -e
install -Dm755 asciijump "\${DESTDIR}\${PREFIX}/bin/asciijump"
if [ -f asciijump.6 ]; then
  install -Dm644 asciijump.6 "\${DESTDIR}\${PREFIX}/share/man/man6/asciijump.6"
fi
if [ -d hills ]; then
  install -d "\${DESTDIR}\${PREFIX}/share/games/asciijump/hills"
  cp -r hills/* "\${DESTDIR}\${PREFIX}/share/games/asciijump/hills/"
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/asciijump" 2>/dev/null || true
fi
`,
    test: elfTest('asciijump'),
  },
});
