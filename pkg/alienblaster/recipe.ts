import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'alienblaster',
  version: '1.1.0',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    "Action-loaded 2D arcade shooter\n Alien Blaster is a classic 2D vertical shoot-'em-up with arcade and two-player modes, multiple weapons, and boss fights.",
  license: 'GPL-2.0-or-later',
  homepage: 'https://www.schwardtnet.de/alienblaster/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source:
    'https://deb.debian.org/debian/pool/main/a/alienblaster/alienblaster_{version}.orig.tar.gz',
  sha256: 'c4081548c05acdd92df4d721c556f6f2c18a60e2bf5c513cb18690ad9d769980',
  build_deps: ['sdl', 'sdl-mixer'],
  deps: ['sdl', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `grep -rl '"\\./\\(images\\|sound\\|cfg\\)/' src/ | xargs -r sed -i 's|"\\./\\(images\\|sound\\|cfg\\)/|"'"\${PREFIX}"'/share/alienblaster/\\1/|g'
sed -i 's|=\\./\\(images\\|sound\\)/|='"\${PREFIX}"'/share/alienblaster/\\1/|g; s|=\\(images\\|sound\\)/|='"\${PREFIX}"'/share/alienblaster/\\1/|g' cfg/*.cfg
`,
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CXX_BIN="\${NDK_BIN}/aarch64-linux-android24-clang++" ;;
  arm) CXX_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
  x86_64) CXX_BIN="\${NDK_BIN}/x86_64-linux-android24-clang++" ;;
  i686) CXX_BIN="\${NDK_BIN}/i686-linux-android24-clang++" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_mixer")"
"\${CXX_BIN}" -O2 -D_GNU_SOURCE \\
  -Isrc \${SDL_CFLAGS} \${CXXFLAGS:-} \\
  src/*.cc \\
  -o alienBlaster \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 alienBlaster "\${DESTDIR}\${PREFIX}/bin/alienblaster.bin"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/bin/alienblaster"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="\${PREFIX:-/data/data/com.termux/files/usr}"
cd "\${APP_PREFIX}/share/alienblaster" && exec "\${APP_PREFIX}/bin/alienblaster.bin" "$@"
EOF
chmod 755 "\${DESTDIR}\${PREFIX}/bin/alienblaster"
install -d "\${DESTDIR}\${PREFIX}/share/alienblaster"
cp -R images sound cfg "\${DESTDIR}\${PREFIX}/share/alienblaster/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/alienblaster.desktop"
[Desktop Entry]
Type=Application
Name=Alien Blaster
Comment=Action-loaded 2D arcade shooter
Exec=alienblaster
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/alienblaster.bin" 2>/dev/null || true
fi
`,
    test: elfTest('alienblaster.bin'),
  },
});
