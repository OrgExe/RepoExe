import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'njam',
  version: '1.25',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    'Pacman-like maze game with multiplayer and level editor\n Njam is a fast-paced Pacman-like arcade game featuring singleplayer, duel, and cooperative multiplayer modes, network play, skins, and a built-in level editor.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://njam.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/n/njam/njam_{version}.orig.tar.gz',
  sha256: '8ed3eee3f387ce5ecdab7dd528f98cf77f65971510964000f2f1dfbf8b6f3000',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-net'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-net'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CXX_BIN="\${NDK_BIN}/aarch64-linux-android24-clang++" ;;
  arm) CXX_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
  x86_64) CXX_BIN="\${NDK_BIN}/x86_64-linux-android24-clang++" ;;
  i686) CXX_BIN="\${NDK_BIN}/i686-linux-android24-clang++" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat <<'EOF' > config.h
#define HAVE_DIRENT_H 1
#define HAVE_FCNTL_H 1
#define HAVE_INTTYPES_H 1
#define HAVE_LIBSDL_IMAGE 1
#define HAVE_LIBSDL_MIXER 1
#define HAVE_LIBSDL_NET 1
#define HAVE_LIMITS_H 1
#define HAVE_MALLOC_H 1
#define HAVE_MEMORY_H 1
#define HAVE_SDL_SDL_H 1
#define HAVE_STDINT_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_IOCTL_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TIME_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_SYS_WAIT_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "njam"
#define PACKAGE_NAME "njam"
#define PACKAGE_VERSION "1.25"
#define STDC_HEADERS 1
#define VERSION "1.25"
EOF
cat <<EOF > src/defaults.h
#define DEFAULT_PREFIX "\${PREFIX}"
#define DEFAULT_LIBDIR "\${PREFIX}/share"
#define PACKAGE "njam"
EOF
sed -i 's/LogFile::LogFile(/LogFile(/g' src/njamedit.cpp
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer SDL_net 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer SDL_net 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer -lSDL_net")"
"\${CXX_BIN}" -O2 -DHAVE_CONFIG_H \\
  -I. -Isrc \${SDL_CFLAGS} \${CXXFLAGS:-} \\
  src/njam.cpp src/njamedit.cpp src/njamfont.cpp src/njamgame.cpp \\
  src/njammap.cpp src/njamnet.cpp src/njamutils.cpp \\
  -o njam \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS}
`,
    install: `install -Dm755 njam "\${DESTDIR}\${PREFIX}/bin/njam"
install -d "\${DESTDIR}\${PREFIX}/share/njam/data" "\${DESTDIR}\${PREFIX}/share/njam/skins" "\${DESTDIR}\${PREFIX}/share/njam/html" "\${DESTDIR}\${PREFIX}/share/njam/levels"
install -m644 njam.conf hiscore.dat "\${DESTDIR}\${PREFIX}/share/njam/"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/njam/data/"
cp -R skins/* "\${DESTDIR}\${PREFIX}/share/njam/skins/"
cp -R html/* "\${DESTDIR}\${PREFIX}/share/njam/html/"
cp -R levels/* "\${DESTDIR}\${PREFIX}/share/njam/levels/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/njam"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/njam" 2>/dev/null || true
fi
`,
    test: elfTest('njam'),
  },
});
