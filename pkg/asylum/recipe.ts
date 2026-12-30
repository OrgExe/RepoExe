import { defineRecipe, elfTest } from '@core/types.ts';

const MAKE_SETUP = `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
  i686) CLANG_PREFIX="i686-linux-android24" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
export CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
export CXX="\${NDK_BIN}/\${CLANG_PREFIX}-clang++"`;

export default defineRecipe({
  name: 'asylum',
  version: '0.3.2',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Surreal platform shoot-em-up game\n Asylum is a port of the classic Acorn Archimedes platform shooter set inside the chaotic mind of a troubled patient, featuring sprawling levels and surreal enemies.',
  license: 'GPL-3.0-or-later',
  homepage: 'https://sdl-asylum.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/a/asylum/asylum_{version}.orig.tar.gz',
  sha256: '94c5bc7de89f185cbc0ac7a4add21e890ca9680a6d01c21841aae69c4b9e724f',
  build_deps: ['sdl', 'sdl-mixer', 'mesa', 'mesa-dev', 'libglvnd', 'libglvnd-dev', 'glu'],
  deps: ['sdl', 'sdl-mixer', 'mesa', 'libglvnd', 'glu'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `${MAKE_SETUP}
rm -f asylum *.o
cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
int setreuid(uid_t r, uid_t e) { (void)r; (void)e; return 0; }
int setregid(gid_t r, gid_t e) { (void)r; (void)e; return 0; }
EOF
"\${CC}" -O2 -c android_privdrop_stub.c -o android_privdrop_stub.o
make -j"\${NPROC:-2}" TARGET_ARCH="" HOST=generic CC="\${CXX}" CFLAGS="-O2 -std=c++03 -funsigned-char -Wno-c++11-narrowing -I\${PREFIX}/include -I\${PREFIX}/include/SDL" INSTALLBIN="\${PREFIX}/bin/asylum" INSTALLRESOURCEPATH="\${PREFIX}/share/games/asylum" INSTALLHISCORES="\${PREFIX}/var/games/asylum" LIBS="android_privdrop_stub.o -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lSDL_mixer -lSDL -lGL -lGLU -lm" build
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/asylum" "\${DESTDIR}\${PREFIX}/var/games/asylum" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 asylum "\${DESTDIR}\${PREFIX}/bin/asylum"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/games/asylum/"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/asylum.desktop"
[Desktop Entry]
Type=Application
Name=Asylum
Comment=Surreal platform shoot-em-up game
Exec=asylum
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/asylum" 2>/dev/null || true
fi
`,
    test: elfTest('asylum'),
  },
});
