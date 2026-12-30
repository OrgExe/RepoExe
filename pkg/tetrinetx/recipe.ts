import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'tetrinetx',
  version: '1.13.16',
  revision: 3,
  auto_update: false,
  section: 'games',
  interface: 'cli',
  tags: ['game::tetris', 'interface::commandline', 'role::program'],
  description: 'Game server for TetriNET\n Dedicated multiplayer server for TetriNET clients.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/tetrinetx',
  maintainer: '@SjnExe',
  build_system: 'make',
  build_deps: ['adns'],
  deps: ['adns'],
  source: 'https://deb.debian.org/debian/pool/main/t/tetrinetx/tetrinetx_{version}.orig.tar.gz',
  sha256: '2b7210a0c8950c13e648d8abc36b7bca8ce58035999526301a715aacd40d15d4',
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
cd src
sed -i 's/getdtablesize()/((int)sysconf(_SC_OPEN_MAX))/g' net.c
sed -i 's|fatal("Can'\\''t determine your hostname!",0);|{ strncpy(s, "localhost.localdomain", UHOSTLEN); s[UHOSTLEN] = 0; return; }|g' net.c
\${CC} \${CFLAGS} -O2 -fno-strength-reduce -Wall -fcommon -Wno-implicit-function-declaration -I"\${PREFIX}/include" main.c -o ../tetrix.linux \${LDFLAGS} -L"\${PREFIX}/lib" -Wl,-rpath="\${PREFIX}/lib" -ladns
`,
    install: `set -e
install -Dm755 tetrix.linux "\${DESTDIR}\${PREFIX}/bin/tetrix"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/tetrix" 2>/dev/null || true
fi
`,
    test: elfTest('tetrix'),
  },
});
