import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'tf',
  version: '4.0s1',
  revision: 1,
  component: 'main',
  section: 'games',
  interface: 'tui',
  tags: ['game::mud', 'interface::text-mode', 'network::client', 'role::program'],
  description:
    'TinyFugue programmable MUD client\n TinyFugue (tf) is a flexible, screen-oriented MUD client designed to connect to text-based multiplayer games.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tinyfugue.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/t/tf/tf_{version}.orig.tar.gz',
  sha256: '2378221f09ff1cfd47859964f3fa85ed292605ecaac32907490a1e3744bd6494',
  build_deps: [],
  deps: [],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    make: `set -e
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat > src/config.h <<'EOF'
#define UNIX 1
#define PLATFORM_UNIX 1
#define CASE_OK 1
#define USE_TERMIOS 1
#define HAVE_STDARG 1
#define HAVE_PROTOTYPES 1
#define HAVE_PWD_H 1
#define HAVE_UNISTD_H 1
#define STDLIB_H <stdlib.h>
#define STRING_H <string.h>
#define MEMORY_H <string.h>
#define UNISTD_H <unistd.h>
#define LOCALE_H <locale.h>
#define SYS_SELECT_H <sys/select.h>
#define NETINET_IN_H <netinet/in.h>
#define ARPA_INET_H <arpa/inet.h>
#define NETDB_H <netdb.h>
#define TIME_T time_t
#define RETSIG void
#define UNAME "Android"
#define HAVE_strchr 1
#define HAVE_strcspn 1
#define HAVE_strerror 1
#define HAVE_strstr 1
#define HAVE_strtod 1
#define HAVE_strtol 1
#define HAVE_strftime 1
#define HAVE_memcpy 1
#define HAVE_bzero 1
#define HAVE_strcasecmp 1
#define HAVE_srand 1
#define HAVE_srandom 1
#define HAVE_fileno 1
#define HAVE_setlocale 1
#define HAVE_getcwd 1
#define HAVE_gettimeofday 1
#define HAVE_tzset 1
#define HAVE_waitpid 1
#define HAVE_connect 1
#define HAVE_gethostbyname 1
#define HAVE_h_errno 1
#define HAVE_STDLIB_H 1
#define HAVE_STRING_H 1
#define HAVE_MEMORY_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_SYS_TIME_H 1
#define HAVE_SYS_SELECT_H 1
#define HAVE_FCNTL_H 1
#define HAVE_ERRNO_H 1
#define HAVE_GETHOSTNAME 1
#define HAVE_TZSET 1
#define HAVE_WAITPID 1
#define HAVE_KILL 1
#define HAVE_GETTIMEOFDAY 1
#define RETSIGTYPE void
EOF
sed -i 's|^extern struct History globalhist\\[\\], localhist\\[\\];|extern struct History *globalhist, *localhist;|' src/history.h
sed -i 's|^struct History globalhist\\[1\\], localhist\\[1\\];|static struct History globalhist_buf[1], localhist_buf[1]; struct History *globalhist = globalhist_buf, *localhist = localhist_buf;|' src/history.c
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -Wno-incompatible-pointer-types \\
  -Wno-implicit-int -Wno-return-type \\
  -DLIBDIR=\\"\${PREFIX}/share/tf-lib\\" \\
  -Isrc -Isrc/regexp \${CFLAGS:-} \\
  src/command.c src/dstring.c src/expand.c src/expr.c src/help.c \\
  src/history.c src/keyboard.c src/macro.c src/main.c src/malloc.c \\
  src/output.c src/process.c src/search.c src/signals.c src/socket.c \\
  src/tfio.c src/tty.c src/util.c src/variable.c src/world.c \\
  src/regexp/regexp.c \\
  -o tf \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} -lm
`,
    install: `install -Dm755 tf "\${DESTDIR}\${PREFIX}/bin/tf"
install -d "\${DESTDIR}\${PREFIX}/share/tf-lib"
cp -R tf-lib/* "\${DESTDIR}\${PREFIX}/share/tf-lib/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/tf-lib"
install -Dm644 src/tf.1.nroffman "\${DESTDIR}\${PREFIX}/share/man/man1/tf.1"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/tf" 2>/dev/null || true
fi
`,
    test: elfTest('tf'),
  },
});
