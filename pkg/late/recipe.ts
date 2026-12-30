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
  name: 'late',
  version: '0.1.0',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Simple game of capturing balls\n Late is a Jezzball-style arcade game where you slice the playfield into smaller areas while dodging bouncing balls.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://late.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source: 'https://deb.debian.org/debian/pool/main/l/late/late_{version}.orig.tar.gz',
  sha256: '29971357fc638501448ee043281967a5b78139e92b9e4e66e5a07e0f64978510',
  build_deps: ['sdl', 'sdl-image'],
  deps: ['sdl', 'sdl-image'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `for f in config.sub config.guess; do
  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
  if [ -n "$SRC" ]; then cp -f "$SRC" "./$f" && chmod +x "./$f"; fi
done
sed -i 's|return string(cuserid(temp));|const char *u = getenv("USER"); return string(u ? u : "player");|' src/arch.cpp 2>/dev/null || sed -i 's|return string(cuserid(temp));|const char *u = getenv("USER"); return string(u ? u : "player");|' arch.cpp 2>/dev/null || true
sed -i 's|char output\\[50\\];|char output[512];|g' src/*.cpp *.cpp 2>/dev/null || true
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
bash ./configure --build="\${BUILD_TRIPLE}" --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --datadir="\${PREFIX}/share" --with-sdl-prefix="\${PREFIX}"
find . -name Makefile -exec sed -i 's|-I/usr/include||g' {} +
`,
    make: `make -j"\${NPROC:-2}"`,
    install: `make DESTDIR="\${DESTDIR}" install || exit $?
if [ ! -f "\${DESTDIR}\${PREFIX}/share/applications/late.desktop" ]; then
  install -d "\${DESTDIR}\${PREFIX}/share/applications"
  cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/late.desktop"
[Desktop Entry]
Type=Application
Name=Late
Comment=Simple game of capturing balls
Exec=late
Categories=Game;ArcadeGame;
EOF
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/late" 2>/dev/null || true
fi
`,
    test: elfTest('late'),
  },
});
