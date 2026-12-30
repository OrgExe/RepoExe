import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'gigalomania',
  version: '1.0.1+ds1',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::strategy', 'uitoolkit::sdl', 'role::program'],
  description:
    '2D real-time strategy god game\n Gigalomania is an open-source 2D real-time strategy god game inspired by Mega-Lo-Mania, where players advance through epochs, build defenses, and conquer rival islands.',
  license: 'GPL-2.0-or-later',
  homepage: 'http://gigalomania.sourceforge.net/',
  maintainer: '@SjnExe',
  build_system: 'make',
  source: 'https://deb.debian.org/debian/pool/main/g/gigalomania/gigalomania_{version}.orig.tar.xz',
  sha256: '3addd1d6330dd49dd6a0f343b808a4513305c35759948aadb19790c4f78f72f3',
  build_deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'libtinyxml'],
  deps: ['sdl2', 'sdl2-image', 'sdl2-mixer', 'libtinyxml'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `sed -i 's|TinyXML/tinyxml.h|tinyxml.h|g' *.h *.cpp
sed -i 's|defined(__ANDROID__)|defined(__GIGALOMANIA_JNI_DISABLED__)|g; s|#ifdef __ANDROID__|#ifdef __GIGALOMANIA_JNI_DISABLED__|g; s|#ifndef __ANDROID__|#ifndef __GIGALOMANIA_JNI_DISABLED__|g' *.h *.cpp
`,
    make: `NDK="\${NDK:-/opt/android-ndk}"
NDK_BIN="\${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
  i686) CLANG_PREFIX="i686-linux-android24" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
CXX="\${NDK_BIN}/\${CLANG_PREFIX}-clang++"
printf '#define DATADIR "%s/share/games/gigalomania"\\n' "\${PREFIX}" > datadir_cfg.h
CXXFLAGS="\${CXXFLAGS:-} -O2 -std=c++14 -include datadir_cfg.h -I. -I\${PREFIX}/include -I\${PREFIX}/include/SDL2"
LDFLAGS="\${LDFLAGS:-} -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib"
SRC="game.cpp gamestate.cpp gui.cpp image.cpp main.cpp panel.cpp player.cpp resources.cpp screen.cpp sector.cpp sound.cpp tutorial.cpp utils.cpp"
OBJS=""
for f in \${SRC}; do
  o="\${f%.cpp}.o"
  "\${CXX}" \${CXXFLAGS} -c "\${f}" -o "\${o}" || exit $?
  OBJS="\${OBJS} \${o}"
done
"\${CXX}" \${OBJS} \${LDFLAGS} -lSDL2_image -lSDL2_mixer -lSDL2 -ltinyxml -lm -o gigalomania
`,
    install: `install -d "\${DESTDIR}\${PREFIX}/bin" "\${DESTDIR}\${PREFIX}/share/games/gigalomania" "\${DESTDIR}\${PREFIX}/share/applications" "\${DESTDIR}\${PREFIX}/share/pixmaps"
install -m 755 gigalomania "\${DESTDIR}\${PREFIX}/bin/gigalomania"
cp -R gfx islands music sound "\${DESTDIR}\${PREFIX}/share/games/gigalomania/"
if [ -f gigalomania64.png ]; then install -m 644 gigalomania64.png "\${DESTDIR}\${PREFIX}/share/pixmaps/gigalomania.png"; fi
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/gigalomania.desktop"
[Desktop Entry]
Type=Application
Name=Gigalomania
Comment=2D real-time strategy god game
Exec=gigalomania
Icon=gigalomania
Categories=Game;StrategyGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/gigalomania" 2>/dev/null || true
fi
`,
    test: elfTest('gigalomania'),
  },
});
