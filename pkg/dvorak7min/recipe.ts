import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'dvorak7min',
  version: '1.6.1+repack',
  revision: 1,
  auto_update: false,
  section: 'games',
  interface: 'tui',
  tags: ['interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  description:
    'Typing tutor to help learn the Dvorak keyboard layout\n Fast ncurses-based typing tutor featuring short interactive lessons.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/dvorak7min',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/d/dvorak7min/dvorak7min_{version}.orig.tar.gz',
  sha256: '4cdef8e4c8c74c28dacd185d1062bfa752a58447772627aded9ac0c87a3b8797',
  build_deps: ['ncurses'],
  deps: ['ncurses'],
  phases: {
    prepare: `sed -i 's/sys_errlist\\[\\([^]]*\\)\\]/strerror(\\1)/g' dvorak7min.c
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
make -j4 dvorak7min \\
  CC="\${CC}" \\
  CFLAGS="\${CFLAGS} -O2 -Wall -DLIMIT_LENGTH=1024 -Wno-implicit-function-declaration -Dindex=strchr -Drindex=strrchr -include string.h -I\${PREFIX}/include -I\${PREFIX}/include/ncursesw" \\
  LDFLAGS="\${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib" \\
  LIBS="-lncursesw"
`,
    install: `set -e
install -Dm755 dvorak7min "\${DESTDIR}\${PREFIX}/bin/dvorak7min"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/dvorak7min" 2>/dev/null || true
fi
`,
    test: elfTest('dvorak7min'),
  },
});
