import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'slimevolley',
  version: '2.4.2+dfsg',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'game::sport', 'uitoolkit::sdl', 'role::program'],
  description:
    'Unrealistic 2D volleyball game\n Slime Volley is a fast-paced 2D volleyball game featuring colorful slimes, AI opponents, themes, and network play.',
  license: 'GPL-3.0-or-later',
  homepage: 'https://slime.tuxfamily.org/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/s/slimevolley/slimevolley_{version}.orig.tar.gz',
  sha256: 'c62e16778ec62f7529ec4ad5949e538a83d700e5cfed84a1a856ee3b657d9820',
  build_deps: ['sdl', 'sdl-image', 'sdl-net', 'sdl-ttf'],
  deps: ['sdl', 'sdl-image', 'sdl-net', 'sdl-ttf'],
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
#define DATA_DIR "\${PREFIX}/share/slimevolley"
#define NET_SUPPORT 1
EOF
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_ttf SDL_net 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_ttf SDL_net 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_ttf -lSDL_net")"
"\${CC_BIN}" -O2 -fcommon \\
  -I. -Isrc \${SDL_CFLAGS} \${CFLAGS:-} \\
  src/audio.c src/clavier.c src/credits.c src/IA.c src/jeu.c \\
  src/menu_jeu.c src/menu_options.c src/menu_princ.c src/menu.c \\
  src/objet.c src/reseau.c src/reseau_inter.c \\
  src/slime.c src/echelle.c src/themes_general.c \\
  src/themes_std.c \\
  -o slimevolley \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 slimevolley "\${DESTDIR}\${PREFIX}/bin/slimevolley"
install -d "\${DESTDIR}\${PREFIX}/share/slimevolley"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/slimevolley/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/slimevolley.desktop"
[Desktop Entry]
Type=Application
Name=Slime Volley
Comment=Unrealistic 2D volleyball game
Exec=slimevolley
Categories=Game;SportsGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/slimevolley" 2>/dev/null || true
fi
`,
    test: elfTest('slimevolley'),
  },
});
