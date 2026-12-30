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
  name: 'bloboats',
  version: '1.0.2+dfsg',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Boat racing game in the spirit of Elasto Mania or X-Moto\n Bloboats is a fast-paced physics-based boat racing arcade game where you leap across waves and obstacles to reach the goal.',
  license: 'GPL-2.0-or-later',
  homepage: 'http://bloboats.dy.fi/about.php',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/b/bloboats/bloboats_{version}.orig.tar.xz',
  sha256: '2f34091dea9223cca824c7d4fa6b9e1d952ad49d82dbde98ba2233cb776418b5',
  build_deps: [
    'sdl',
    'sdl-image',
    'sdl-mixer',
    'sdl-net',
    'mesa',
    'mesa-dev',
    'libglvnd',
    'libglvnd-dev',
    'glu',
  ],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-net', 'mesa', 'libglvnd', 'glu'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `${MAKE_SETUP}
cat <<EOF > "\${TMPDIR:-/tmp}/sdl-config-wrap"
#!/bin/sh
exec /bin/sh "\${PREFIX}/bin/sdl-config" "\\$@"
EOF
chmod +x "\${TMPDIR:-/tmp}/sdl-config-wrap"
sed -i 's|if(modes > 0)|if(modes != NULL \\&\\& modes != (SDL_Rect**)-1)|g' src/menu.cpp
sed -i '/Couldn.t load sample/{n; s|exit(1);|return NULL;|;}' src/sound.cpp
sed -i 's|if (Config.sounds) return Mix_PlayChannel(channel, chunk, loops);|if (Config.sounds \\&\\& chunk) return Mix_PlayChannel(channel, chunk, loops);|' src/sound.cpp
sed -i 's|if (Config.sounds) return Mix_VolumeChunk(chunk, volume);|if (Config.sounds \\&\\& chunk) return Mix_VolumeChunk(chunk, volume);|' src/sound.cpp
mkdir -p bin
make -j"\${NPROC:-2}" TARGET_ARCH="" TARGET=DEFAULT CXX_DEFAULT="\${CXX}" SDLCONFIG_DEFAULT="\${TMPDIR:-/tmp}/sdl-config-wrap" STRIP_DEFAULT=true PREFIX="\${PREFIX}" DATADIR="\${PREFIX}/share/games/bloboats/data" BINARYDIR="\${PREFIX}/bin" CONFIGDIR="\${PREFIX}/etc" CXXFLAGS_DEFAULT="-O2 -std=c++03 -Wno-c++11-narrowing -I\${PREFIX}/include -I\${PREFIX}/include/SDL -o bin/bloboats" LIBS_DEFAULT="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lSDL_image -lSDL_mixer -lSDL_net -lSDL -lGL -lGLU -lm"
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/etc" "\${DESTDIR}\${PREFIX}/share/games/bloboats/data" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 bin/bloboats "\${DESTDIR}\${PREFIX}/bin/bloboats"
if [ -f bloboats.dirs ]; then install -m 644 bloboats.dirs "\${DESTDIR}\${PREFIX}/etc/bloboats.dirs"; fi
if [ -d data ]; then cp -R data/* "\${DESTDIR}\${PREFIX}/share/games/bloboats/data/"; fi
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/bloboats.desktop"
[Desktop Entry]
Type=Application
Name=Bloboats
Comment=Boat racing game in the spirit of Elasto Mania
Exec=bloboats
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/bloboats" 2>/dev/null || true
fi
`,
    test: elfTest('bloboats'),
  },
});
