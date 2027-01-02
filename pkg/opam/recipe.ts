import { defineRecipe, elfTest } from '@core/types.ts';

export default defineRecipe({
  name: 'opam',
  version: '2.6.1',
  revision: 2,
  arch: ['aarch64', 'x86_64'],
  section: 'devel',
  interface: 'cli',
  description: 'A source-based package manager for OCaml',
  license: 'LGPL-2.1-only',
  homepage: 'https://opam.ocaml.org/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  deps: ['libc++', 'ocaml', 'unzip'],
  recommends: ['bzip2', 'curl', 'git', 'm4', 'make', 'patch', 'rsync', 'tar', 'xz-utils'],
  source: 'https://github.com/ocaml/opam/releases/download/{version}/opam-full-{version}.tar.gz',
  sha256: 'ebbaffa4192e69d612d2c1a5fc5a15b32730322d7e34bc4456ad4076bb987007',
  phases: {
    configure: `set -e
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/opam-hostbuild-\${TARGET_ARCH}"
rm -rf "\${HOSTBUILD_DIR}"
mkdir -p "\${HOSTBUILD_DIR}"

. "\${REPO_ROOT:-.}/scripts/setup/ocaml.sh"
repoexe_setup_ocaml "\${HOSTBUILD_DIR}" "\${TARGET_ARCH:-aarch64}"

case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) HOST_TRIPLE="aarch64-linux-android" ;;
  x86_64) HOST_TRIPLE="x86_64-linux-android" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac

export PATH="\${HOSTBUILD_DIR}/host-ocaml/bin:\${PATH}"

./configure \\
  --prefix="\${PREFIX}" \\
  --host="\${HOST_TRIPLE}" \\
  --mandir="\${PREFIX}/share/man" \\
  --with-vendored-deps \\
  --disable-static \\
  MAKE=make
`,
    make: `set -e
NPROC="$(nproc)"
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/opam-hostbuild-\${TARGET_ARCH}"
export PATH="\${HOSTBUILD_DIR}/host-ocaml/bin:\${PATH}"
export CC="\${CC_BIN}"
export CXX="\${CXX_BIN}"
export AR="\${AR_BIN}"
export RANLIB="\${RANLIB_BIN}"

make -C src_ext dune-local.stamp
make src_ext/dune-local/_boot/dune.exe -j"\${NPROC}"

export OCAMLFIND_CONF="\${HOSTBUILD_DIR}/findlib.conf"
src_ext/dune-local/_boot/dune.exe build \\
  --profile=release \\
  --root . \\
  -x android \\
  -j "\${NPROC}" \\
  -- _build/default.android/src/client/opamMain.exe _build/default.android/src/tools/opam_installer.exe
`,
    install: `set -e
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/opam-hostbuild-\${TARGET_ARCH}"
install -Dm755 "_build/default.android/src/client/opamMain.exe" "\${DESTDIR}\${PREFIX}/bin/opam"
install -Dm755 "_build/default.android/src/tools/opam_installer.exe" "\${DESTDIR}\${PREFIX}/bin/opam-installer"
mkdir -p "\${DESTDIR}\${PREFIX}/etc/profile.d"
cat > "\${DESTDIR}\${PREFIX}/etc/profile.d/opam.sh" <<EOF
export DUNE_CONFIG__LANDLOCK="\${DUNE_CONFIG__LANDLOCK:-disabled}"
export LUV_USE_SYSTEM_LIBUV="\${LUV_USE_SYSTEM_LIBUV:-yes}"
export CAML_LD_LIBRARY_PATH="\${CAML_LD_LIBRARY_PATH:+\\$CAML_LD_LIBRARY_PATH:}\${OPAM_SWITCH_PREFIX:-\\$HOME/.opam/default}/lib/stublibs:\${PREFIX}/lib/ocaml/stublibs"
EOF
rm -rf "\${HOSTBUILD_DIR}"
`,
    test: elfTest('opam'),
  },
});
