import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'dossizola',
  version: '1.0',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::board', 'uitoolkit::sdl', 'interface::x11', 'role::program'],
  description:
    "Isola board game with nice graphics\n Do'SSi Zo'la is an SDL implementation of the Isola board game featuring animations and an AI opponent.",
  license: 'GPL-2.0-or-later',
  homepage: 'https://dossizola.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/d/dossizola/dossizola_{version}.orig.tar.gz',
  sha256: '14169c2f6dc2132c32a2bef6bc449615bcc802dc31bab7b8c5ec306f2612ecc0',
  build_deps: ['sdl', 'sdl-image'],
  deps: ['sdl', 'sdl-image'],
  resources: {
    zram: 0,
    swap: 0,
    tmpfs: 2,
  },
  phases: {
    make: `set -e
NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
sed -i 's|strcat (imgpath, "/images/");|strcpy (imgpath, DATADIR "/images/");|g' dossizola/main.c
sed -i 's|strcpy (imgpath, "./images/");|strcpy (imgpath, DATADIR "/images/");|g' dossizola/main.c
sed -i 's|int\\[\\]\\[\\]|int[][YCASEMAX+2]|g' dossizola/isola.h
sed -i 's|^int FPS;|extern int FPS;|; s|^char imgpath \\[128\\];|extern char imgpath [128];|; s|^char fichier \\[160\\];|extern char fichier [160];|' dossizola/isola.h
printf '\\nint FPS;\\nchar imgpath [128];\\nchar fichier [160];\\n' >> dossizola/main.c
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image")"
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -DDATADIR=\\"\${PREFIX}/share/dossizola\\" \\
  -Idossizola \${SDL_CFLAGS} \${CFLAGS:-} \\
  dossizola/menu.c dossizola/jeu.c dossizola/ia.c dossizola/fct.c dossizola/main.c \\
  -o dossizola-bin \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 dossizola-bin "\${DESTDIR}\${PREFIX}/bin/dossizola"
install -d "\${DESTDIR}\${PREFIX}/share/dossizola/images"
cp -R dossizola/images/*.png "\${DESTDIR}\${PREFIX}/share/dossizola/images/"
chmod -R a+rX,g-w,o-w "\${DESTDIR}\${PREFIX}/share/dossizola"
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/dossizola" 2>/dev/null || true
fi
`,
    test: elfTest('dossizola'),
  },
});
