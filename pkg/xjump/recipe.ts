import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'xjump',
  version: '2.9.3',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'interface::x11', 'role::program'],
  description:
    'Jumping game for X\n Xjump is a classic vertical jumping arcade game where you leap up descending platforms inside a tower as fast as possible.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://github.com/hugomg/xjump/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/x/xjump/xjump_{version}.orig.tar.gz',
  sha256: '8949d1f917f0b6f27383b05ea74e1c382b6b94bc416b59b87683d6ba64a77ca4',
  build_deps: ['libx11', 'libxaw', 'libxpm', 'libxt'],
  deps: ['libx11', 'libxaw', 'libxpm', 'libxt'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat <<EOF > config.h
#define PACKAGE_NAME "xjump"
#define MAJOR_VERSION "2"
#define MINOR_VERSION "9"
#define VERSION "2.9.3"
EOF
X_CFLAGS="$(pkg-config --cflags x11 xaw7 xpm xt 2>/dev/null || echo "-I\${PREFIX}/include")"
X_LIBS="$(pkg-config --libs x11 xaw7 xpm xt 2>/dev/null || echo "-L\${PREFIX}/lib -lXaw -lXmu -lXt -lXpm -lX11")"
cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
#include <unistd.h>
int setgroups(size_t size, const gid_t *list) { (void)size; (void)list; return 0; }
int setresuid(uid_t r, uid_t e, uid_t s) { (void)r; (void)e; (void)s; return 0; }
int setresgid(gid_t r, gid_t e, gid_t s) { (void)r; (void)e; (void)s; return 0; }
EOF
"\${CC_BIN}" -O2 -std=c99 -fcommon -Wno-implicit-function-declaration \\
  -DXJUMP_THEMES_DIR=\\"\${PREFIX}/share/xjump/themes\\" \\
  -DXJUMP_SPRITES_FILEPATH=\\"\${PREFIX}/share/xjump/themes/default.xpm\\" \\
  -DXJUMP_HIGHSCORE_FILEPATH=\\"\${PREFIX}/var/games/xjump/highscores\\" \\
  -DXJUMP_HIGHSCORE_ENTRIES=20 \\
  -DXJUMP_GLOBAL_SETTINGS_DIR=\\"\${PREFIX}/etc\\" \\
  -DXJUMP_CONFIG_FILENAME='"xjump.conf"' \\
  -I. -Isrc \${X_CFLAGS} \${CFLAGS:-} \\
  android_privdrop_stub.c src/game.c src/main.c src/misc.c src/record.c src/resource.c src/safestr.c \\
  -o xjump \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${X_LIBS} -lm
`,
    install: `install -Dm755 xjump "\${DESTDIR}\${PREFIX}/bin/xjump"
install -d "\${DESTDIR}\${PREFIX}/share/xjump/themes" "\${DESTDIR}\${PREFIX}/var/games/xjump"
cp -R themes/* "\${DESTDIR}\${PREFIX}/share/xjump/themes/"
install -Dm644 xjump.6 "\${DESTDIR}\${PREFIX}/share/man/man6/xjump.6"
install -Dm644 xjump.desktop "\${DESTDIR}\${PREFIX}/share/applications/xjump.desktop"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/xjump" 2>/dev/null || true
fi
`,
    test: elfTest('xjump'),
  },
});
