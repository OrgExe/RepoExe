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
  name: 'gav',
  version: '0.9.1',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'GPL Arcade Volleyball\n GAV is a fast-paced remake of the classic DOS Arcade Volleyball game with AI opponents, themes, and network multiplayer support.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://gav.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/g/gav/gav_{version}.orig.tar.gz',
  sha256: 'b0c76ac988810360ec74dcbcf785143813f164acbfab0725e99d321c004e36ee',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-net'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer', 'sdl-net'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `${MAKE_SETUP}
sed -i 's|sdl-config|/bin/sh \${PREFIX}/bin/sdl-config|g' CommonHeader Makefile* 2>/dev/null || true
sed -i 's|strip gav|true|g' Makefile
make -j"\${NPROC:-2}" TARGET_ARCH="" CC="\${CC}" CXX="\${CXX}" LD="\${NDK_BIN}/ld.lld" CXXFLAGS="-O2 -std=c++03 -Wno-c++11-narrowing -I. -I.. -Imenu -Iautoma -Inet -I../menu -I../automa -I../net -I\${PREFIX}/include -I\${PREFIX}/include/SDL -DAUDIO -DDATADIR=\\"\${PREFIX}/share/games/gav/\\"" LDFLAGS="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lSDL_image -lSDL_mixer -lSDL_net -lSDL -lm"
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/gav" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 gav "\${DESTDIR}\${PREFIX}/bin/gav.bin"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/bin/gav"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="\${PREFIX:-/data/data/com.termux/files/usr}"
cd "\${APP_PREFIX}/share/games/gav" && exec "\${APP_PREFIX}/bin/gav.bin" "$@"
EOF
chmod 755 "\${DESTDIR}\${PREFIX}/bin/gav"
if [ -d themes ]; then cp -R themes "\${DESTDIR}\${PREFIX}/share/games/gav/"; fi
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/gav.desktop"
[Desktop Entry]
Type=Application
Name=GAV
Comment=GPL Arcade Volleyball
Exec=gav
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/gav.bin" 2>/dev/null || true
fi
`,
    test: elfTest('gav.bin'),
  },
});
