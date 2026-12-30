import { defineRecipe } from '@core/types.ts';

export default defineRecipe({
  name: 'kxl',
  version: '1.2.4',
  revision: 2,
  component: 'gui',
  section: 'libs',
  interface: 'gui',
  tags: ['uitoolkit::xlib', 'role::shared-lib'],
  description:
    'X11 game development library\n KXL is a lightweight C library for 2D X11 arcade games providing sprite/bitmap rendering, keyboard input, and PulseAudio sound playback.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/kxl',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/k/kxl/kxl_{version}.orig.tar.gz',
  sha256: '87264e3de5c309b78cdca63a48f0331356af57865faf2d3c5d907cd5a984f54e',
  build_deps: ['libx11', 'pulseaudio'],
  deps: ['libx11', 'pulseaudio'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `sed -i 's|KXL_Root->WinFont = XLoadQueryFont(KXL_Root->Display, str);|KXL_Root->WinFont = XLoadQueryFont(KXL_Root->Display, str); if (!KXL_Root->WinFont) KXL_Root->WinFont = XLoadQueryFont(KXL_Root->Display, "fixed");|' src/KXLvisual.c
`,
    make: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
  i686) CLANG_PREFIX="i686-linux-android24" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
CFLAGS="\${CFLAGS:-} -O2 -fPIC -fcommon -DUSE_PULSEAUDIO -Wno-implicit-function-declaration -Wno-int-conversion -I\${PREFIX}/include"
LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -Wl,-soname,libKXL.so"
"\${CC}" \${CFLAGS} -shared \${LDFLAGS} -o src/libKXL.so src/KXLmisc.c src/KXLsound.c src/KXLvisual.c src/KXLimage.c -lX11 -lpulse-simple -lpulse -lm
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/lib" "\${DESTDIR}\${PREFIX}/include" "\${DESTDIR}\${PREFIX}/share/aclocal"
install -m 755 src/libKXL.so "\${DESTDIR}\${PREFIX}/lib/libKXL.so"
ln -sf libKXL.so "\${DESTDIR}\${PREFIX}/lib/libKXL-${'1.2.4'}.so"
install -m 644 src/KXL.h "\${DESTDIR}\${PREFIX}/include/KXL.h"
if [ -f KXL.m4 ]; then install -m 644 KXL.m4 "\${DESTDIR}\${PREFIX}/share/aclocal/KXL.m4"; fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/lib/libKXL.so" 2>/dev/null || true
fi
`,
    test: `test -f "\${PREFIX}/include/KXL.h" || test -f "\${DESTDIR}\${PREFIX}/include/KXL.h"
test -f "\${PREFIX}/lib/libKXL.so" || test -f "\${DESTDIR}\${PREFIX}/lib/libKXL.so"
`,
  },
});
