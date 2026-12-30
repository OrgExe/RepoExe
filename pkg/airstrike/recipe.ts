import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'airstrike',
  version: '0.99+1.0pre6a',
  revision: 2,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'uitoolkit::sdl', 'role::program'],
  description:
    '2D dogfight game in the tradition of Biplanes\n Airstrike is a 2D biplane dogfighting game featuring physics, clouds, cannons, bombs, and two-player split/shared play.',
  license: 'GPL-2.0-or-later',
  homepage: 'https://icculus.org/airstrike/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/a/airstrike/airstrike_{version}.orig.tar.gz',
  sha256: 'bbc52e48b3f293b0ffd8ffe0b0fd9da9d5b3886561fc3bb16f858e797823d78b',
  build_deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  deps: ['sdl', 'sdl-image', 'sdl-mixer'],
  resources: { zram: 0, swap: 0, tmpfs: 2 },
  phases: {
    prepare: `sed -i 's|#define ROOT_CONFIG_FILE "airstrikerc"|#define ROOT_CONFIG_FILE "'"\${PREFIX}"'/etc/airstrikerc"|g' src/config.h
sed -i 's|datapath "data"|datapath "'"\${PREFIX}"'/share/airstrike/data"|g' airstrikerc
sed -i 's|datapath "./data"|datapath "'"\${PREFIX}"'/share/airstrike/data"|g' airstrikerc
grep -q "\${PREFIX}/share/airstrike/data" airstrikerc
`,
    make: `NDK_BIN="\${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) CC_BIN="\${NDK_BIN}/aarch64-linux-android24-clang" ;;
  arm) CC_BIN="\${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
  x86_64) CC_BIN="\${NDK_BIN}/x86_64-linux-android24-clang" ;;
  i686) CC_BIN="\${NDK_BIN}/i686-linux-android24-clang" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac
SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I\${PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L\${PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
CFILES="$(find src -name '*.c' | sort)"
"\${CC_BIN}" -O2 -DUSE_SOUND -DINLINE=inline \\
  -Isrc -Isrc/sprite -Isrc/support \${SDL_CFLAGS} \${CFLAGS:-} \\
  \${CFILES} \\
  -o airstrike \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${SDL_LIBS} -lm
`,
    install: `install -Dm755 airstrike "\${DESTDIR}\${PREFIX}/bin/airstrike.bin"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/bin/airstrike"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="\${PREFIX:-/data/data/com.termux/files/usr}"
cd "\${APP_PREFIX}/share/airstrike" && exec "\${APP_PREFIX}/bin/airstrike.bin" "$@"
EOF
chmod 755 "\${DESTDIR}\${PREFIX}/bin/airstrike"
install -Dm644 airstrikerc "\${DESTDIR}\${PREFIX}/etc/airstrikerc"
install -d "\${DESTDIR}\${PREFIX}/share/airstrike/data"
cp -R data/* "\${DESTDIR}\${PREFIX}/share/airstrike/data/"
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/airstrike.desktop"
[Desktop Entry]
Type=Application
Name=Airstrike
Comment=2D biplane dogfight game
Exec=airstrike
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/airstrike.bin" 2>/dev/null || true
fi
`,
    test: elfTest('airstrike.bin'),
  },
});
