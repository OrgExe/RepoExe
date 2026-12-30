import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'tenmado',
  version: '0.10',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    "Hard-core shoot 'em up game in blue-or-red world\n Tenmado is a vertically scrolling shoot-'em-up featuring a unique color-chain scoring system inspired by classic polarity shooters.",
  license: 'GPL-2.0-only',
  homepage: 'http://www.interq.or.jp/libra/oohara/tenmado/index.html',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/t/tenmado/tenmado_{version}.orig.tar.gz',
  sha256: 'e3279c52352147564850742735501f24c9264036a4faa819bfaa1eff772bf1b4',
  build_deps: ['sdl', 'sdl-image'],
  deps: ['sdl', 'sdl-image'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat <<EOF > config.h
#define PACKAGE "tenmado"
#define VERSION "0.10"
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_IMAGE 1
#define STDC_HEADERS 1
#define DATADIR "\${PREFIX}/share"
#define LOCALSTATEDIR "\${PREFIX}/var"
EOF
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image")"
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -DHAVE_CONFIG_H \\
  -DDATADIR=\\"\${PREFIX}/share\\" \\
  -DLOCALSTATEDIR=\\"\${PREFIX}/var\\" \\
  -I. -Ihappy-L -Ilibbac -Ilibtenm \${SDL_CFLAGS} \${CFLAGS:-} \\
  *.c happy-L/*.c libbac/*.c libtenm/*.c \\
  -o tenmado \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 tenmado "\${DESTDIR}\${PREFIX}/bin/tenmado"
install -d "\${DESTDIR}\${PREFIX}/share/games/tenmado/image" "\${DESTDIR}\${PREFIX}/share/games/tenmado/default" "\${DESTDIR}\${PREFIX}/var/games/tenmado"
cp -R happy-L/image/* "\${DESTDIR}\${PREFIX}/share/games/tenmado/image/"
cp -R happy-L/default/* "\${DESTDIR}\${PREFIX}/share/games/tenmado/default/"
if [ -d save ]; then cp -R save/* "\${DESTDIR}\${PREFIX}/var/games/tenmado/" 2>/dev/null || true; fi
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/tenmado.desktop"
[Desktop Entry]
Type=Application
Name=Tenmado
Comment=Hard-core shoot 'em up game
Exec=tenmado
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/tenmado" 2>/dev/null || true
fi
`,
    test: elfTest('tenmado'),
  },
});
