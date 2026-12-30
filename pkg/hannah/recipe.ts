import { defineRecipe, elfTest } from '@core/types.ts';

const AUTOTOOLS_SETUP = `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
export CC="\${NDK_BIN}/\${CLANG_PREFIX}-clang"
export CXX="\${NDK_BIN}/\${CLANG_PREFIX}-clang++"
export CPP="\${CC} -E"
export CXXCPP="\${CXX} -E"
export AR="\${NDK_BIN}/llvm-ar"
export RANLIB="\${NDK_BIN}/llvm-ranlib"
export CFLAGS="\${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -I\${PREFIX}/include -I\${PREFIX}/include/SDL2"
export CXXFLAGS="\${CXXFLAGS:-} -O2 -Wno-c++11-narrowing -I\${PREFIX}/include -I\${PREFIX}/include/SDL2"
export LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -largp"`;

export default defineRecipe({
  name: 'hannah',
  version: '2.0.1+ds1',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    "Pacman-like game, child friendly\n Hannah's Horse is a colorful, child-friendly arcade game inspired by Pac-Man where Hannah collects carrots and dodges ghosts.",
  license: 'GPL-2.0-or-later',
  homepage: 'https://github.com/hannahshorse/hannah',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/h/hannah/hannah_{version}.orig.tar.gz',
  sha256: '6b7ab0f7563370036b011fafd2eda2ca2a3bd9d4a3a36ac3f3c49060f2050577',
  build_deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-ttf', 'argp'],
  deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-ttf', 'argp'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `autoreconf -fi || true
for f in config.sub config.guess; do
  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
  if [ -n "$SRC" ]; then cp -f "$SRC" "./$f" && chmod +x "./$f"; fi
done
`,
    configure: `${AUTOTOOLS_SETUP}
export CONFIG_SHELL=/bin/bash
BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
bash ./configure --build="\${BUILD_TRIPLE}" --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --datadir="\${PREFIX}/share"
find . -name Makefile -exec sed -i 's|-I/usr/include||g' {} +
`,
    make: `make -j"\${NPROC:-2}"`,
    install: `make DESTDIR="\${DESTDIR}" install || exit $?
if [ ! -f "\${DESTDIR}\${PREFIX}/share/applications/hannah.desktop" ]; then
  install -d "\${DESTDIR}\${PREFIX}/share/applications"
  cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/hannah.desktop"
[Desktop Entry]
Type=Application
Name=Hannah's Horse
Comment=Pacman-like game, child friendly
Exec=hannah
Categories=Game;ArcadeGame;
EOF
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/hannah" 2>/dev/null || true
fi
`,
    test: elfTest('hannah'),
  },
});
