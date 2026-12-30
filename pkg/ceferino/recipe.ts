import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'ceferino',
  version: '0.97.8+svn37',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'game::platform', 'uitoolkit::sdl', 'role::program'],
  description:
    'Action game similar to Super Pang\n Don Ceferino Hazaña is a fast-paced 2D arcade game inspired by Super Pang where you pop bouncing balls across Argentine landscapes.',
  license: 'GPL-2.0-or-later',
  homepage: 'http://www.losersjuegos.com.ar/juegos/ceferino',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/c/ceferino/ceferino_{version}.orig.tar.gz',
  sha256: 'b52ccce6051e78d8c368d76335d027442162e6bac44709ef06627a8fa8cb2fc6',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CXX_BIN="\${NDK_BIN}/aarch64-linux-android24-clang++" ;;
  arm) CXX_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
  x86_64) CXX_BIN="\${NDK_BIN}/x86_64-linux-android24-clang++" ;;
  i686) CXX_BIN="\${NDK_BIN}/i686-linux-android24-clang++" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
cat <<EOF > config.h
#define PACKAGE "ceferino"
#define GETTEXT_PACKAGE "ceferino"
#define VERSION "0.97.8"
#define HAVE_LIBSDL 1
#define HAVE_LIBSDL_IMAGE 1
#define HAVE_LIBSDL_MIXER 1
#define STDC_HEADERS 1
#define DATADIR "\${PREFIX}/share/ceferino"
#define LOCALEDIR "\${PREFIX}/share/locale"
EOF
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
"\${CXX_BIN}" -O2 -Wno-c++11-narrowing -DHAVE_CONFIG_H -DDATADIR=\\"\${PREFIX}/share/ceferino\\" -DLOCALEDIR=\\"\${PREFIX}/share/locale\\" \\
  -I. -Isrc \${SDL_CFLAGS} \${CXXFLAGS:-} \\
  src/actor.cc src/audio.cc src/barra.cc src/bloque.cc src/bomba.cc \\
  src/comojugar.cc src/creditos.cc src/final.cc src/fuente.cc src/fuente2.cc \\
  src/gaucho.cc src/grafico.cc src/intro.cc src/item.cc src/item_menu.cc \\
  src/juego.cc src/libgrafico.cc src/main.cc src/marcas.cc src/menu.cc \\
  src/mundo.cc src/nivel.cc src/opciones.cc src/pelota.cc src/procesos.cc \\
  src/simple_sprite.cc src/tiro.cc src/utils.cc \\
  -o ceferino \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 ceferino "\${DESTDIR}\${PREFIX}/bin/ceferino"
install -d "\${DESTDIR}\${PREFIX}/share/ceferino"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/ceferino/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/ceferino.desktop"
[Desktop Entry]
Type=Application
Name=Ceferino
Comment=Action game similar to Super Pang
Exec=ceferino
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/ceferino" 2>/dev/null || true
fi
`,
    test: elfTest('ceferino'),
  },
});
