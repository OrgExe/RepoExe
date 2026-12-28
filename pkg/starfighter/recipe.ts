import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'starfighter',
  version: '2.4',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    '2D side-scrolling space shooter game\n Project: Starfighter is an old-school 2D shoot-em-up where you pilot a stolen starfighter against the tyrannical Weapco corporation across multiple solar systems.',
  license: 'GPL-3.0-or-later',
  homepage: 'https://pr-starfighter.github.io/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/s/starfighter/starfighter_{version}.orig.tar.gz',
  sha256: '25a7bf0f3ee17c02698c71ad6469c47fe2b5a6066a62498ce2c8373d643afa46',
  build_deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-ttf', 'pango'],
  deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-ttf', 'pango'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat <<'EOF' > config.h
#define HAVE_ATEXIT 1
#define HAVE_CTYPE_H 1
#define HAVE_ERRNO_H 1
#define HAVE_INTTYPES_H 1
#define HAVE_LOCALE_H 1
#define HAVE_MALLOC 1
#define HAVE_MATH_H 1
#define HAVE_MEMORY_H 1
#define HAVE_MKDIR 1
#define HAVE_PWD_H 1
#define HAVE_STDINT_H 1
#define HAVE_STDIO_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_TIME_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "starfighter"
#define PACKAGE_NAME "Project: Starfighter"
#define PACKAGE_VERSION "2.4"
#define STDC_HEADERS 1
#define VERSION "2.4"
EOF
PKG_CFLAGS="$(pkg-config --cflags sdl2 SDL2_image SDL2_mixer SDL2_ttf pango)"
PKG_LIBS="$(pkg-config --libs sdl2 SDL2_image SDL2_mixer SDL2_ttf pango)"
"\${CC_BIN}" -O2 -DHAVE_CONFIG_H \\
  -DVERSION=\\"2.4\\" \\
  -DDATADIR=\\"\${PREFIX}/share/starfighter\\" \\
  -I. -Isrc \${PKG_CFLAGS} \${CFLAGS:-} \\
  src/*.c \\
  -o starfighter \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${PKG_LIBS} -lm
`,
    install: `install -Dm755 starfighter "\${DESTDIR}\${PREFIX}/bin/starfighter"
install -d "\${DESTDIR}\${PREFIX}/share/starfighter/data" "\${DESTDIR}\${PREFIX}/share/starfighter/gfx" "\${DESTDIR}\${PREFIX}/share/starfighter/music" "\${DESTDIR}\${PREFIX}/share/starfighter/sound"
install -m644 data/credits.txt data/ipa_font_license.txt data/TakaoPGothic.ttf "\${DESTDIR}\${PREFIX}/share/starfighter/data/"
cp -R gfx/*.png gfx/*.jpg "\${DESTDIR}\${PREFIX}/share/starfighter/gfx/"
cp -R music/*.ogg music/*.mod music/*.xm music/*.it music/*.s3m "\${DESTDIR}\${PREFIX}/share/starfighter/music/" 2>/dev/null || true
cp -R sound/*.ogg sound/*.wav "\${DESTDIR}\${PREFIX}/share/starfighter/sound/" 2>/dev/null || true
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/starfighter"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/starfighter" 2>/dev/null || true
fi
`,
    test: elfTest('starfighter'),
  },
});
