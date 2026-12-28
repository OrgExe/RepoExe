import { defineRecipe, elfTest } from '@core/types.ts';

const OCAML_VERSION = '5.5.2';
const OCAML_SHA256 = 'bb3ffef5e4fce4f04915b9f254f570663311e1f227fd669aa87a5ef7de9a1523';

export default defineRecipe({
  name: 'opam',
  version: '2.6.1',
  arch: ['aarch64', 'x86_64'],
  section: 'devel',
  interface: 'cli',
  description: 'A source-based package manager for OCaml',
  license: 'LGPL-2.1-only',
  homepage: 'https://opam.ocaml.org/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  heavy_build: true,
  deps: ['curl', 'git', 'libc++', 'ocaml', 'patch', 'tar', 'unzip'],
  recommends: ['bzip2', 'm4', 'make', 'rsync', 'xz-utils'],
  source: 'https://github.com/ocaml/opam/releases/download/{version}/opam-full-{version}.tar.gz',
  sha256: 'ebbaffa4192e69d612d2c1a5fc5a15b32730322d7e34bc4456ad4076bb987007',
  phases: {
    configure: `set -e
NPROC="$(nproc)"
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/opam-hostbuild-\${TARGET_ARCH}"
rm -rf "\${HOSTBUILD_DIR}"
mkdir -p "\${HOSTBUILD_DIR}/ocaml-src"

OCAML_TAR="\${TMPDIR:-/tmp}/ocaml-${OCAML_VERSION}.tar.gz"
if [ ! -f "\${OCAML_TAR}" ]; then
  curl -fsSL -o "\${OCAML_TAR}" "https://github.com/ocaml/ocaml/releases/download/${OCAML_VERSION}/ocaml-${OCAML_VERSION}.tar.gz"
fi
echo "${OCAML_SHA256}  \${OCAML_TAR}" | sha256sum -c -
tar -xf "\${OCAML_TAR}" -C "\${HOSTBUILD_DIR}/ocaml-src" --strip-components=1

(
  cd "\${HOSTBUILD_DIR}/ocaml-src"
  unset CFLAGS CXXFLAGS LDFLAGS CPPFLAGS CC CXX AR RANLIB STRIP AS ASPP
  export PATH="/usr/bin:/bin:/usr/local/bin"
  ./configure \\
    --prefix="\${HOSTBUILD_DIR}/host-ocaml" \\
    --disable-ocamldoc \\
    --without-zstd
  make -j"\${NPROC}"
  make install
)

case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) HOST_TRIPLE="aarch64-linux-android" ;;
  x86_64) HOST_TRIPLE="x86_64-linux-android" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac

export PATH="\${HOSTBUILD_DIR}/host-ocaml/bin:\${PATH}"

cp -a "\${HOSTBUILD_DIR}/ocaml-src" "\${HOSTBUILD_DIR}/cross-src"
(
  cd "\${HOSTBUILD_DIR}/cross-src"
  make distclean >/dev/null 2>&1 || true
  export CC="\${CC_BIN}"
  export AS="\${CC_BIN} -c"
  export ASPP="\${CC_BIN} -c"
  export AR="\${AR_BIN}"
  export RANLIB="\${RANLIB_BIN}"
  export STRIP="\${STRIP_BIN}"
  export LDFLAGS="\${LDFLAGS:-} -lm"
  ./configure \\
    --prefix="\${PREFIX}" \\
    --target="\${HOST_TRIPLE}" \\
    TARGET_LIBDIR="\${PREFIX}/lib/ocaml" \\
    --mandir="\${PREFIX}/share/man" \\
    --disable-ocamldoc \\
    --without-zstd \\
    PARTIALLD="ld -r" \\
    ac_cv_func_getentropy=no \\
    ac_cv_func_getlogin_r=no
  make crossopt -j"\${NPROC}"
)

mkdir -p "\${HOSTBUILD_DIR}/cross-bin"
for bin in ocamlc.opt ocamlopt.opt tools/ocamldep.opt tools/ocamlmklib tools/ocamlobjinfo.opt; do
  name="\${bin##*/}"
  cp "\${HOSTBUILD_DIR}/cross-src/\${bin}" "\${HOSTBUILD_DIR}/cross-bin/\${name%.opt}"
done
for bin in ocaml ocamllex ocamlyacc ocamlrun; do
  ln -sf "\${HOSTBUILD_DIR}/host-ocaml/bin/\${bin}" "\${HOSTBUILD_DIR}/cross-bin/\${bin}"
done

cat > "\${HOSTBUILD_DIR}/findlib.conf" <<EOF
ocamlc(android) = "\${HOSTBUILD_DIR}/cross-bin/ocamlc"
ocamlopt(android) = "\${HOSTBUILD_DIR}/cross-bin/ocamlopt"
ocamldep(android) = "\${HOSTBUILD_DIR}/cross-bin/ocamldep"
ocamlmklib(android) = "\${HOSTBUILD_DIR}/cross-bin/ocamlmklib"
path(android) = "\${PREFIX}/lib/ocaml"
destdir(android) = "\${PREFIX}/lib/ocaml"
EOF

./configure \\
  --prefix="\${PREFIX}" \\
  --host="\${HOST_TRIPLE}" \\
  --mandir="\${PREFIX}/share/man" \\
  --with-vendored-deps \\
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
