import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'vodovod',
  version: '1.10',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::puzzle', 'uitoolkit::sdl', 'role::program'],
  description:
    'Pipe connecting game\n Vodovod is a free cross-platform pipe connecting game where you build a pipeline from the house to the storage tank before water overflows.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://tracker.debian.org/pkg/vodovod',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/v/vodovod/vodovod_{version}.orig.tar.gz',
  sha256: 'ba30919eed676e9d1ab7dc57b72813039eb658fa26442b921c29a489d5c082df',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `grep -rl '"data/' *.cpp *.h | xargs -r sed -i 's|"data/|"'"\${PREFIX}"'/share/vodovod/data/|g'
sed -i 's/bool operator<(const HiScore& h)/bool operator<(const HiScore\\& h) const/g' hiscore.h
`,
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CXX_BIN="\${NDK_BIN}/aarch64-linux-android24-clang++" ;;
  arm) CXX_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
  x86_64) CXX_BIN="\${NDK_BIN}/x86_64-linux-android24-clang++" ;;
  i686) CXX_BIN="\${NDK_BIN}/i686-linux-android24-clang++" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
"\${CXX_BIN}" -O2 \\
  -I. \${SDL_CFLAGS} \${CXXFLAGS:-} \\
  game.cpp map.cpp resource.cpp main.cpp allmenus.cpp njamfont.cpp \\
  sutils.cpp menu.cpp hiscore.cpp effects.cpp config.cpp keys.cpp \\
  -o vodovod \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 vodovod "\${DESTDIR}\${PREFIX}/bin/vodovod"
install -d "\${DESTDIR}\${PREFIX}/share/vodovod"
cp -R data "\${DESTDIR}\${PREFIX}/share/vodovod/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/vodovod.desktop"
[Desktop Entry]
Type=Application
Name=Vodovod
Comment=Pipe connecting puzzle game
Exec=vodovod
Categories=Game;LogicGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/vodovod" 2>/dev/null || true
fi
`,
    test: elfTest('vodovod'),
  },
});
