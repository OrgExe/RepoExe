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
export CFLAGS="\${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -I\${PREFIX}/include -I\${PREFIX}/include/SDL"
export CXXFLAGS="\${CXXFLAGS:-} -O2 -Wno-c++11-narrowing -I\${PREFIX}/include -I\${PREFIX}/include/SDL"
export LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"`;

export default defineRecipe({
  name: 'lgeneral',
  version: '1.4.4',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::strategy', 'uitoolkit::sdl', 'role::program'],
  description:
    'Strategy game in the tradition of Panzer General\n LGeneral is a turn-based strategy game heavily inspired by Panzer General with hex maps, fog of war, and campaign support.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://lgames.sourceforge.net/LGeneral/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/l/lgeneral/lgeneral_{version}.orig.tar.gz',
  sha256: '0a26b495716cdcab63b49a294ba31649bc0abe74ce0df48276e52f4a6f323a95',
  build_deps: ['sdl', 'sdl-mixer'],
  deps: ['sdl', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `for f in config.sub config.guess; do
  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
  if [ -n "$SRC" ]; then cp -f "$SRC" "./$f" && chmod +x "./$f"; fi
done
`,
    configure: `${AUTOTOOLS_SETUP}
cat <<EOF > "\${TMPDIR:-/tmp}/sdl-config-wrap"
#!/bin/sh
exec /bin/sh "\${PREFIX}/bin/sdl-config" "\\$@"
EOF
chmod +x "\${TMPDIR:-/tmp}/sdl-config-wrap"
export SDL_CONFIG="\${TMPDIR:-/tmp}/sdl-config-wrap"
export CONFIG_SHELL=/bin/bash
sed -i 's|PATH="\\$prefix/bin:\\$prefix/usr/bin:\\$PATH"|:|g; s|PATH="\\$sdl_prefix/bin:\\$PATH"|:|g' configure
BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
bash ./configure --build="\${BUILD_TRIPLE}" --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --datadir="\${PREFIX}/share" --disable-nls --with-sdl-prefix="\${PREFIX}"
find . -name Makefile -exec sed -i 's|-I/usr/include||g' {} +
`,
    make: `make -j"\${NPROC:-2}"`,
    install: `make DESTDIR="\${DESTDIR}" install || exit $?
if [ ! -f "\${DESTDIR}\${PREFIX}/share/applications/lgeneral.desktop" ]; then
  install -d "\${DESTDIR}\${PREFIX}/share/applications"
  cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/lgeneral.desktop"
[Desktop Entry]
Type=Application
Name=LGeneral
Comment=Turn-based strategy game
Exec=lgeneral
Categories=Game;StrategyGame;
EOF
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/lgeneral" 2>/dev/null || true
fi
`,
    test: elfTest('lgeneral'),
  },
});
