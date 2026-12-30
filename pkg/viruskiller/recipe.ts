import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'viruskiller',
  version: '1.03-1+dfsg1',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Game about viruses invading your computer\n Virus Killer is a fast-paced arcade shooting game where you destroy incoming viruses before they steal your files.',
  license: 'GPL-2.0-or-later',
  homepage: 'http://www.parallelrealities.co.uk/projects/virusKiller.php',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/v/viruskiller/viruskiller_{version}.orig.tar.gz',
  sha256: 'b2861cfabbd799f885bcfbb3cbca88b08246eb5734e0a6f44dabcd0a1858ae4d',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-net', 'sdl-ttf', 'zlib'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-net', 'sdl-ttf', 'zlib'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `sed -i '/^static inline void strlcat(/d; /^static inline void strlcpy(/d' src/headers.h 2>/dev/null || true
sed -i '1i #include <unistd.h>' src/main.cpp
sed -i '/atexit(cleanup);/a\\	if (chdir(PAKLOCATION) != 0) {}' src/main.cpp
sed -i 's/SDLNet_TCP_Recv(socket, in, 512);/int _vk_n = SDLNet_TCP_Recv(socket, in, 511); if (_vk_n <= 0) { SDLNet_TCP_Close(socket); close(); return 0; } in[_vk_n] = 0;/' src/CMedalServer.cpp
sed -i 's/sscanf(token, "%[*]s %d %\\[\\^\\\\n\\\\r\\]", &response, message);/if (sscanf(token, "%*s %d %127[^\\\\n\\\\r]", \\&response, message) != 2) break;/' src/CMedalServer.cpp
sed -i 's|userHome = pass->pw_dir;|userHome = pass ? pass->pw_dir : getenv("HOME");|' src/init.cpp
sed -i 's|if (pass == NULL)|if (pass == NULL \\&\\& getenv("HOME") == NULL)|' src/init.cpp
`,
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CXX_BIN="\${NDK_BIN}/aarch64-linux-android24-clang++" ;;
  arm) CXX_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
  x86_64) CXX_BIN="\${NDK_BIN}/x86_64-linux-android24-clang++" ;;
  i686) CXX_BIN="\${NDK_BIN}/i686-linux-android24-clang++" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
PKG_CFLAGS="$(pkg-config --cflags sdl SDL_mixer SDL_image SDL_ttf SDL_net)"
PKG_LIBS="$(pkg-config --libs sdl SDL_mixer SDL_image SDL_ttf SDL_net)"
SRCS="$(find src -name '*.cpp' ! -name 'pak.cpp' | sort)"
"\${CXX_BIN}" -O2 -Wno-error -DVERSION=1.03 -DRELEASE=1 -DUSEPAK=0 \\
  -DPAKNAME='"viruskiller.pak"' \\
  -DPAKLOCATION=\\"\${PREFIX}/share/viruskiller/\\" \\
  -DSAFEDIR=\\"\${PREFIX}/tmp/\\" \\
  -DUNIX -DGAMEPLAYMANUAL=\\"\${PREFIX}/share/doc/viruskiller/manual.html\\" \\
  -DMEDAL_SERVER_HOST='"www.parallelrealities.co.uk"' \\
  -DMEDAL_SERVER_PORT=80 \\
  -Isrc \${PKG_CFLAGS} \${CXXFLAGS:-} \\
  \${SRCS} \\
  -o viruskiller \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${PKG_LIBS} -lz -lm
`,
    install: `install -Dm755 viruskiller "\${DESTDIR}\${PREFIX}/bin/viruskiller"
install -d "\${DESTDIR}\${PREFIX}/share/viruskiller"
cp -R data gfx "\${DESTDIR}\${PREFIX}/share/viruskiller/"
if [ -d sound ]; then cp -R sound "\${DESTDIR}\${PREFIX}/share/viruskiller/"; fi
if [ -d music ]; then cp -R music "\${DESTDIR}\${PREFIX}/share/viruskiller/"; fi
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/viruskiller.desktop"
[Desktop Entry]
Type=Application
Name=Virus Killer
Comment=Arcade game about viruses invading your computer
Exec=viruskiller
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/viruskiller" 2>/dev/null || true
fi
`,
    test: elfTest('viruskiller'),
  },
});
