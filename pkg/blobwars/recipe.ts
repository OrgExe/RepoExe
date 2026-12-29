import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'blobwars',
  version: '2.00',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'game::platform', 'uitoolkit::sdl', 'role::program'],
  description:
    'Platform shooting game\n Blob Wars: Metal Blob Solid is a 2D platform shooter featuring Bob the Blob rescuing captured friends across 25 missions.',
  license: 'GPL-2.0-or-later',
  homepage: 'http://blobwars.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/b/blobwars/blobwars_{version}.orig.tar.gz',
  sha256: 'c406279f6cdf2aed3c6edb8d8be16efeda0217494acd525f39ee2bd3e77e4a99',
  build_deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-net', 'sdl2-ttf', 'zlib'],
  deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'sdl2-net', 'sdl2-ttf', 'zlib'],
  resources: { zram: 0, swap: 0, tmpfs: 4 },
  phases: {
    prepare: `sed -i 's/ -Werror//g' Makefile
sed -i '/^static inline void strlcat(/d; /^static inline void strlcpy(/d' src/headers.h
`,
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CXX_BIN="\${NDK_BIN}/aarch64-linux-android24-clang++" ;;
  arm) CXX_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
  x86_64) CXX_BIN="\${NDK_BIN}/x86_64-linux-android24-clang++" ;;
  i686) CXX_BIN="\${NDK_BIN}/i686-linux-android24-clang++" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
PKG_CFLAGS="$(pkg-config --cflags sdl2 SDL2_mixer SDL2_image SDL2_ttf SDL2_net)"
PKG_LIBS="$(pkg-config --libs sdl2 SDL2_mixer SDL2_image SDL2_ttf SDL2_net)"
make -j4 blobwars \\
  CXX="\${CXX_BIN}" \\
  PREFIX="\${PREFIX}" \\
  DATADIR="\${PREFIX}/share/blobwars/" \\
  DOCDIR="\${PREFIX}/share/doc/blobwars/" \\
  LOCALEDIR="\${PREFIX}/share/locale/" \\
  USEPAK=0 \\
  CXXFLAGS="-O2 -Wno-error \${PKG_CFLAGS} -DVERSION=2.00 -DRELEASE=1 -DUSEPAK=0 -DPAKNAME='\\"blobwars.pak\\"' -DPAKLOCATION='\\"\${PREFIX}/share/blobwars/\\"' -DUNIX -DGAMEPLAYMANUAL='\\"\${PREFIX}/share/doc/blobwars/index.html\\"' -DLOCALEDIR='\\"\${PREFIX}/share/locale/\\"' -DMEDAL_SERVER_HOST='\\"www.parallelrealities.co.uk\\"' -DMEDAL_SERVER_PORT=80 \${CXXFLAGS:-}" \\
  LIBS="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${PKG_LIBS} -lz -lm"
`,
    install: `install -Dm755 blobwars "\${DESTDIR}\${PREFIX}/bin/blobwars"
install -d "\${DESTDIR}\${PREFIX}/share/blobwars"
cp -R data gfx sound music "\${DESTDIR}\${PREFIX}/share/blobwars/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/blobwars.desktop"
[Desktop Entry]
Type=Application
Name=Blob Wars
Comment=Platform shooting game
Exec=blobwars
Categories=Game;ActionGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/blobwars" 2>/dev/null || true
fi
`,
    test: elfTest('blobwars'),
  },
});
