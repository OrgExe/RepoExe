import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'omega-rpg',
  version: '0.90-pa9',
  revision: 3,
  auto_update: false,
  section: 'games',
  interface: 'tui',
  tags: ['game::rpg:rogue', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  description:
    'Complex rogue-like game of dungeon exploration\n Classic terminal roguelike RPG featuring towns, guilds, countryside, and deep dungeons.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/omega-rpg',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/o/omega-rpg/omega-rpg_{version}.orig.tar.gz',
  sha256: '1c91efa6939a9ca550cd0fad910fcc94c735893f33f6f80974632a65cca6fc42',
  build_deps: ['ncurses'],
  deps: ['ncurses'],
  phases: {
    prepare: `sed -i "s|#define OMEGALIB \\"./lib/\\"|#define OMEGALIB \\"\${PREFIX}/share/games/omega-rpg/\\"|" defs.h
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
# Build host helper tools first
(cd tools && make CC=gcc)
(cd tools/libsrc && make maps.dat)
gcc -O2 -o genclr genclr.c
gcc -E -DBSD -DOMEGA_CLRGEN *.[ch] | ./genclr clrgen.c clrgen.h
./tools/makedate > date.c
# Cross-compile omega
cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
int setreuid(uid_t r, uid_t e) { (void)r; (void)e; return 0; }
int setregid(gid_t r, gid_t e) { (void)r; (void)e; return 0; }
EOF
"\${CC}" -O2 -c android_privdrop_stub.c -o android_privdrop_stub.o
make -j4 omega \\
  CC="\${CC}" \\
  CFLAGS="\${CFLAGS} -O2 -DBSD -fcommon -Wno-implicit-function-declaration -Wno-implicit-int -Wno-return-type -I\${PREFIX}/include -I\${PREFIX}/include/ncursesw" \\
  CPPFLAGS="" \\
  OPDEF="" \\
  CUROBJ="" \\
  LDFLAGS="\${LDFLAGS} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib" \\
  LIBS="android_privdrop_stub.o -lncursesw"
`,
    install: `set -e
install -Dm755 omega "\${DESTDIR}\${PREFIX}/bin/omega-rpg"
install -d "\${DESTDIR}\${PREFIX}/share/games/omega-rpg"
cp -r lib/* "\${DESTDIR}\${PREFIX}/share/games/omega-rpg/"
if [ -f maps.dat ]; then
  install -Dm644 maps.dat "\${DESTDIR}\${PREFIX}/share/games/omega-rpg/maps.dat"
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/omega-rpg" 2>/dev/null || true
fi
`,
    test: elfTest('omega-rpg'),
  },
});
