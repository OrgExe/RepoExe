import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'animals',
  version: '202601041054Z',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'cli',
  tags: ['game::trivia', 'interface::commandline', 'role::program'],
  description:
    'Traditional AI animal guessing game\n Classic 20-questions style game that learns new animals and questions in a SQLite database.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/animals',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/a/animals/animals_{version}.orig.tar.gz',
  sha256: '134c5507cb4336ccd3faa203ef686fab50d6c8521abd84e217c547bed5d34207',
  build_deps: ['libsqlite'],
  deps: ['libsqlite'],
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
\${CXX} \${CXXFLAGS} -O2 -Wall -std=c++20 -I\${PREFIX}/include "-DDbName=\\"\${PREFIX}/var/games/animals/animals.sqlite3\\"" -c main.cc sqlite-stuff.cc str-conversions.cc util.cc
\${CXX} \${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -o animals main.o sqlite-stuff.o str-conversions.o util.o -lsqlite3
`,
    install: `set -e
install -Dm755 animals "\${DESTDIR}\${PREFIX}/bin/animals"
install -d "\${DESTDIR}\${PREFIX}/var/games/animals"
if [ -f animals.6 ]; then
  install -Dm644 animals.6 "\${DESTDIR}\${PREFIX}/share/man/man6/animals.6"
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/animals" 2>/dev/null || true
fi
`,
    test: elfTest('animals'),
  },
});
