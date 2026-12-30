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
  name: 'komi',
  version: '1.04',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    'Single player arcade game with Komi the Space Frog\n Komi is a quirky single-player arcade game where you guide Komi the Space Frog to catch coins with his retractable tongue while dodging hazards.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://komi.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/k/komi/komi_{version}.orig.tar.gz',
  sha256: '9a6852b44197e04832861b684390971c5a85c0405edc0a555fe6fdd9a5325721',
  build_deps: ['sdl', 'sdl-mixer'],
  deps: ['sdl', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `${MAKE_SETUP}
make -j"\${NPROC:-2}" TARGET_ARCH="" CC="\${CC}" CFLAGS="-O2 -std=c99 -Wno-implicit-function-declaration -I\${PREFIX}/include -I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT -DDATAPATH=\\\\\\"\${PREFIX}/share/games/komidata/\\\\\\"" SDL_LIB="-L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib -lSDL_mixer -lSDL -lm"
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/komidata" "\${DESTDIR}\${PREFIX}/share/applications"
install -m 755 komi "\${DESTDIR}\${PREFIX}/bin/komi"
cp -R komidata/* "\${DESTDIR}\${PREFIX}/share/games/komidata/"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/komi.desktop"
[Desktop Entry]
Type=Application
Name=Komi
Comment=Arcade game with Komi the Space Frog
Exec=komi
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/komi" 2>/dev/null || true
fi
`,
    test: elfTest('komi'),
  },
});
