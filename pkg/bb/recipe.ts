import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'bb',
  version: '1.3rc1',
  revision: 2,
  component: 'main',
  section: 'games',
  interface: 'tui',
  tags: ['game::demo', 'interface::text-mode', 'role::program', 'uitoolkit::aalib'],
  description:
    'ASCII-art demo based on AAlib\n BB is a high-quality audio-visual demonstration rendered in ASCII art using AAlib.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://aa-project.sourceforge.net/bb/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/b/bb/bb_{version}.orig.tar.gz',
  sha256: '9355b9e0e73863aa473d312b40bb4b071e1d50a8f1c3db553ddf31e814e296c8',
  build_deps: ['aalib'],
  deps: ['aalib'],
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
sed -i 's|^#define REGISTERS(n) .*|#define REGISTERS(n)|' config.h
cat > aconfig.h <<'EOF'
#define STDC_HEADERS 1
#define TIME_WITH_SYS_TIME 1
#define RETSIGTYPE void
#define HAVE_ALLOCA 1
#define HAVE_ALLOCA_H 1
#define HAVE_GETTIMEOFDAY 1
#define HAVE_SELECT 1
#define HAVE_STRDUP 1
#define HAVE_STRSTR 1
#define HAVE_STRTOL 1
#define HAVE_FCNTL_H 1
#define HAVE_LIMITS_H 1
#define HAVE_MALLOC_H 1
#define HAVE_SYS_IOCTL_H 1
#define HAVE_SYS_TIME_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "bb"
#define VERSION "1.3rc1"
EOF
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration \\
  -DSOUNDDIR=\\"\${PREFIX}/share/bb\\" \\
  -I. -I\${PREFIX}/include \${CFLAGS:-} \\
  autopilo.c backconv.c bb.c credits.c credits2.c ctrl87.c \\
  fk1.c fk2.c fk3.c fk4.c formulas.c hh1.c hh2.c hh3.c hh4.c \\
  image.c julia.c kt1.c kt2.c kt3.c kt4.c main.c messager.c \\
  minilzo.c ms1.c ms2.c ms3.c ms4.c print.c \\
  scene1.c scene2.c scene3.c scene4.c scene5.c scene7.c scene8.c scene9.c \\
  tex.c textform.c timers.c uncompfn.c zeb.c zoom.c \\
  -o bb \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} -laa -lm
`,
    install: `install -Dm755 bb "\${DESTDIR}\${PREFIX}/bin/bb"
install -Dm644 bb.1 "\${DESTDIR}\${PREFIX}/share/man/man1/bb.1"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/bb" 2>/dev/null || true
fi
`,
    test: elfTest('bb'),
  },
});
