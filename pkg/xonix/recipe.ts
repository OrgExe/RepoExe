import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'xonix',
  version: '1.5',
  revision: 1,
  component: 'gui',
  section: 'games',
  interface: 'gui',
  tags: ['game::arcade', 'interface::x11', 'role::program'],
  description:
    'X11 arcade game capturing screen area\n Xonix is a classic arcade game where you steer a runner to claim playfield territory while dodging bouncing balls and patrolling eaters.',
  license: 'MIT',
  homepage: 'https://github.com/dl8dtl/xonix',
  maintainer: '@SjnExe',
  build_system: 'custom',
  source: 'https://deb.debian.org/debian/pool/main/x/xonix/xonix_{version}.orig.tar.gz',
  sha256: '2e34c8734ac317825d6a8522694aea02d5c8626dc29d4b1e0a080ed9bdbaba80',
  build_deps: ['libx11', 'libxaw', 'libxmu', 'libxpm', 'libxt'],
  deps: ['libx11', 'libxaw', 'libxmu', 'libxpm', 'libxt'],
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
X_CFLAGS="$(pkg-config --cflags x11 xaw7 xmu xpm xt 2>/dev/null || echo "-I\${PREFIX}/include")"
X_LIBS="$(pkg-config --libs x11 xaw7 xmu xpm xt 2>/dev/null || echo "-L\${PREFIX}/lib -lXaw -lXmu -lXt -lXpm -lX11")"
"\${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -DUSE_X11 \\
  -DXONIXDIR=\\"\${PREFIX}/var/games/xonix\\" \\
  -I. \${X_CFLAGS} \${CFLAGS:-} \\
  xonix.c x11.c stack.c \\
  -o xonix \\
  -L\${PREFIX}/lib -Wl,-rpath=\${PREFIX}/lib \${LDFLAGS:-} \${X_LIBS} -lm
`,
    install: `install -Dm755 xonix "\${DESTDIR}\${PREFIX}/bin/xonix"
install -d "\${DESTDIR}\${PREFIX}/var/games/xonix" "\${DESTDIR}\${PREFIX}/share/X11/app-defaults"
if [ -f Xonix.ad ]; then install -m644 Xonix.ad "\${DESTDIR}\${PREFIX}/share/X11/app-defaults/Xonix"; fi
install -d "\${DESTDIR}\${PREFIX}/share/applications"
cat <<'EOF' > "\${DESTDIR}\${PREFIX}/share/applications/xonix.desktop"
[Desktop Entry]
Type=Application
Name=Xonix
Comment=Classic territory-capture arcade game
Exec=xonix
Categories=Game;ArcadeGame;
EOF
if command -v termux-elf-cleaner >/dev/null 2>&1; then
  termux-elf-cleaner "\${DESTDIR}\${PREFIX}/bin/xonix" 2>/dev/null || true
fi
`,
    test: elfTest('xonix'),
  },
});
