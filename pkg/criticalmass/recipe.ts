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
export CFLAGS="\${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -Wno-int-conversion -I\${PREFIX}/include -I\${PREFIX}/include/SDL"
export CXXFLAGS="\${CXXFLAGS:-} -O2 -std=c++03 -Wno-c++11-narrowing -I\${PREFIX}/include -I\${PREFIX}/include/SDL"
export CPPFLAGS="\${CPPFLAGS:-} -I\${PREFIX}/include"
export LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"`;

export default defineRecipe({
  name: 'criticalmass',
  version: '1.0.2',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Shoot-em-up game (Critter)\n Critical Mass (also known as Critter) is an OpenGL space shoot-em-up with fast-paced wave combat, boss battles, and vivid arcade visuals.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://sourceforge.net/projects/criticalmass/',
  maintainer: '@SjnExe',
  build_system: 'autotools',
  source:
    'https://deb.debian.org/debian/pool/main/c/criticalmass/criticalmass_{version}.orig.tar.bz2',
  sha256: '846db2d30d39e559612328594084a7aef980169948b2cfaee9fddec8ffdef724',
  build_deps: [
    'sdl',
    'sdl-image',
    'sdl-mixer',
    'libpng',
    'libcurl',
    'mesa',
    'mesa-dev',
    'libglvnd',
    'libglvnd-dev',
    'zlib',
  ],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'libpng', 'libcurl', 'mesa', 'libglvnd', 'zlib'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `for f in config.sub config.guess; do
  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
  if [ -n "$SRC" ]; then
    cp -f "$SRC" "./$f" && chmod +x "./$f"
    if [ -d curl ]; then cp -f "$SRC" "curl/$f" && chmod +x "curl/$f"; fi
  fi
done
sed -i 's|-lpng12|-lpng|g; s|lib_png12|lib_png|g; s|HAVE_LIBPNG12|HAVE_LIBPNG|g' configure
sed -i 's|png->io_ptr|png_get_io_ptr(png)|g; s|_png->jmpbuf|png_jmpbuf(_png)|g' utilssdl/PNG.cpp
if [ -f curl/configure.gnu ]; then
  sed -i 's|--disable-ipv6|--disable-ipv6 "$@"|' curl/configure.gnu
fi
sed -i 's|operator<( DirectoryEntry |operator<( const DirectoryEntry |g; s|, DirectoryEntry |, const DirectoryEntry |g' tools/Packer.cpp
sed -i '1i #include <zlib.h>' game/main.cpp
sed -i 's|" - "__TIME__" "__DATE__|" - " __TIME__ " " __DATE__|g' game/main.cpp
find utils utilsgl utilssdl game -type f \\( -name '*.cpp' -o -name '*.hpp' \\) -exec sed -i -E '/struct hash</!s/\\bhash</HASH_NAMESPACE::hash</g' {} +
cat <<'EOF' > utils/FindHash.hpp
#ifndef _HashFind_hpp_
#define _HashFind_hpp_
template< class _KeyT, class _MapT >
typename _MapT::mapped_type findHash( const _KeyT &trigger, _MapT &hashMap )
{
    typename _MapT::const_iterator ci = hashMap.find( trigger);
    return ci == hashMap.end() ? 0 : ci->second;
}
#endif
EOF
`,
    configure: `${AUTOTOOLS_SETUP}
mkdir -p "\${TMPDIR:-/tmp}/sdl-bin"
cat <<EOF > "\${TMPDIR:-/tmp}/sdl-bin/sdl-config"
#!/bin/sh
exec /bin/sh "\${PREFIX}/bin/sdl-config" "\\$@"
EOF
chmod +x "\${TMPDIR:-/tmp}/sdl-bin/sdl-config"
export PATH="\${TMPDIR:-/tmp}/sdl-bin:\${PATH}"
export CONFIG_SHELL=/bin/bash
sed -i 's|PATH="\\$prefix/bin:\\$prefix/usr/bin:\\$PATH"|:|g; s|PATH="\\$sdl_prefix/bin:\\$PATH"|:|g' configure
BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
bash ./configure --build="\${BUILD_TRIPLE}" --host="\${HOST_TRIPLE}" --prefix="\${PREFIX}" --bindir="\${PREFIX}/bin" --datadir="\${PREFIX}/share" --with-sdl-prefix="\${PREFIX}" --disable-dyngl LIBS="\${LIBS:-} -lpng -lz -lGL -lcurl -lm"
find . -name Makefile -exec sed -i 's|-I/usr/include||g' {} +
`,
    make: `HOST_CXX="$(command -v /usr/bin/g++ || command -v g++)"
if [ ! -f game/resource.dat ]; then
  mkdir -p tools/host-inc
  touch tools/host-inc/SDL.h
  grep -v USE_LZMA defines.h > tools/host-inc/defines.h
  "\${HOST_CXX}" -O2 -std=c++03 -Wno-c++11-narrowing -DTIMER_USE_GETTIMEOFDAY -UUSE_LZMA -include cstring -include cstdlib -include cstdio -Itools/host-inc -I. -Iutils -DHAVE_CONFIG_H -DUSE_ZLIB -o tools/Packer-host tools/Packer.cpp utils/Config.cpp utils/Endian.cpp utils/FPS.cpp utils/Random.cpp utils/R250.cpp utils/ResourceManager.cpp utils/Trace.cpp utils/Value.cpp utils/WalkDirectory.cpp utils/zStream.cpp utils/zStreamBufferImplZLib.cpp -lz
  (cd game && ../tools/Packer-host ../data/description_file resource.dat)
fi
make -j"\${NPROC:-2}"`,
    install: `make DESTDIR="\${DESTDIR}" install || exit $?
if [ ! -f "\${DESTDIR}\${PREFIX}/share/applications/criticalmass.desktop" ]; then
  install -d "\${DESTDIR}\${PREFIX}/share/applications"
  cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/criticalmass.desktop"
[Desktop Entry]
Type=Application
Name=Critical Mass
Comment=OpenGL space shoot-em-up game
Exec=critter
Categories=Game;ArcadeGame;
EOF
fi
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/critter" 2>/dev/null || true
fi
`,
    test: elfTest('critter'),
  },
});
