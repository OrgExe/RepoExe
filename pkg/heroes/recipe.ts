import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'heroes',
  version: '0.21',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Collect powerups and avoid your opponents trails\n Heroes is a Tron/Nibbles-inspired arcade game where players steer vehicles through varied terrain, collecting powerups and dodging trails across multiple game modes.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://heroes.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/h/heroes/heroes_{version}.orig.tar.gz',
  sha256: '1264981d37d0fa12905ca627e6329c22ae6db10a1abaf3ec9b9c7357d391b54f',
  build_deps: ['sdl', 'sdl-mixer'],
  deps: ['sdl', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `for f in config.sub config.guess; do
  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
  if [ -n "$SRC" ]; then
    find . -name "$f" -exec cp -f "$SRC" {} \\; -exec chmod +x {} \\;
  fi
done
sed -i 's|^static a_pcx_image tile_set_img;|a_pcx_image tile_set_img;|' src/hedlite.c
`,
    configure: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
export CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
export AR="\${NDK_BIN}/llvm-ar"
export RANLIB="\${NDK_BIN}/llvm-ranlib"
export CPPFLAGS="\${CPPFLAGS:-} -I\${PREFIX}/include -I\${PREFIX}/include/SDL"
export CFLAGS="\${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -Wno-int-conversion -I\${PREFIX}/include -I\${PREFIX}/include/SDL"
export LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"
mkdir -p "\${TMPDIR:-/tmp}/sdl-bin"
cat <<EOF > "\${TMPDIR:-/tmp}/sdl-bin/sdl-config"
#!/bin/sh
exec /bin/sh "\${PREFIX}/bin/sdl-config" "\\$@"
EOF
chmod +x "\${TMPDIR:-/tmp}/sdl-bin/sdl-config"
export PATH="\${TMPDIR:-/tmp}/sdl-bin:\${PATH}"
export SDL_CONFIG="\${TMPDIR:-/tmp}/sdl-bin/sdl-config"
export CONFIG_SHELL=/bin/bash
BUILD_TRIPLE="$(sh ./tools/config.guess 2>/dev/null || sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
bash ./configure --build="\${BUILD_TRIPLE}" --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --datadir="\${PREFIX}/share" --with-sdl="\${PREFIX}" --with-sdl-mixer="\${PREFIX}" --disable-nls LIBS="\${LIBS:-} -lm"
sed -i 's|-lSDL_mixer|-lSDL_mixer -lm|g' src/Makefile
`,
    make: `cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
int setuid(uid_t u) { (void)u; return 0; }
int setgid(gid_t g) { (void)g; return 0; }
int seteuid(uid_t u) { (void)u; return 0; }
int setegid(gid_t g) { (void)g; return 0; }
int setreuid(uid_t r, uid_t e) { (void)r; (void)e; return 0; }
int setregid(gid_t r, gid_t e) { (void)r; (void)e; return 0; }
int setresuid(uid_t r, uid_t e, uid_t s) { (void)r; (void)e; (void)s; return 0; }
int setresgid(gid_t r, gid_t e, gid_t s) { (void)r; (void)e; (void)s; return 0; }
EOF
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
"\${CC_BIN}" -O2 -c android_privdrop_stub.c -o android_privdrop_stub.o
make -j"\${NPROC:-2}" LIBS="-lm $(pwd)/android_privdrop_stub.o"`,
    install: `set -e
make DESTDIR="\${DESTDIR}" install
DATA_TAR="\${TMPDIR:-/tmp}/heroes-data_1.5.orig.tar.gz"
curl -fsSL -o "\${DATA_TAR}" "https://deb.debian.org/debian/pool/main/h/heroes-data/heroes-data_1.5.orig.tar.gz"
echo "af2af6b1fd83636db03d0d2aa77243d31dccd1cb14a20269ed765edb2bb4ff43  \${DATA_TAR}" | sha256sum -c -
install -d "\${DESTDIR}\${PREFIX}/share/heroes"
tar -xzf "\${DATA_TAR}" -C "\${TMPDIR:-/tmp}"
for d in levels pics tilesets; do
  test -d "\${TMPDIR:-/tmp}/heroes-data-1.5/\${d}"
  cp -R "\${TMPDIR:-/tmp}/heroes-data-1.5/\${d}" "\${DESTDIR}\${PREFIX}/share/heroes/"
done
rm -rf "\${DATA_TAR}" "\${TMPDIR:-/tmp}/heroes-data-1.5"
rm -f "\${DESTDIR}\${PREFIX}/share/heroes/levels/Makefile.inc" "\${DESTDIR}\${PREFIX}/share/heroes/pics/Makefile.inc" "\${DESTDIR}\${PREFIX}/share/heroes/tilesets/Makefile.inc"
if [ ! -f "\${DESTDIR}\${PREFIX}/share/applications/heroes.desktop" ]; then
  install -d "\${DESTDIR}\${PREFIX}/share/applications"
  cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/heroes.desktop"
[Desktop Entry]
Type=Application
Name=Heroes
Comment=Tron/Nibbles-inspired arcade game
Exec=heroes
Categories=Game;ArcadeGame;
EOF
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/heroes" 2>/dev/null || true
fi
`,
    test: elfTest('heroes'),
  },
});
