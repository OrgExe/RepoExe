import { defineRecipe, elfTest } from '@core/types.ts';

const OPAM_VERSION = '2.6.1';
const OPAM_SHA256 = 'b533d393a6967150d6ef41cb3d71e147e93ecbabeb59e921aa412c0ae79ebe3d';
const PCRE2_VERSION = '10.47';
const PCRE2_SHA256 = 'c08ae2388ef333e8403e670ad70c0a11f1eed021fd88308d7e02f596fcd9dc16';
const NEKO_VERSION_TAG = 'v2-4-1';
const NEKO_SHA256 = '702282028190dffa2078b00cca515b8e2ba889186a221df2226d2b6deb3ffaca';
const HAXELIB_COMMIT = '4000137b822989eacb1e1c370470ee1c9ecdf4b8';
const HAXELIB_SHA256 = 'd89c3f551d4808b7a57e5615b312aed23cad4e06fe572cdbae0ec89c9f0b9601';
const HX3COMPAT_COMMIT = 'f1f18201e5c0479cb5adf5f6028788b37f37b730';
const HX3COMPAT_SHA256 = 'd100de5f606c18530371eed83abacc1c208266db25cfe2fac3877430353a6f2e';
const HOST_HAXE_SHA256 = 'a156b3d039daa572f1f9329870ee753e3c39b7514fe8c818069323579659acca';

export default defineRecipe({
  name: 'haxe',
  version: '4.3.7',
  arch: ['aarch64', 'x86_64'],
  section: 'devel',
  interface: 'cli',
  description:
    'Open source high-level strictly-typed programming language with a fast optimizing cross-compiler',
  license: 'GPL-2.0-or-later',
  homepage: 'https://haxe.org/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  heavy_build: true,
  resources: {
    zram: 16,
    swap: 16,
    tmpfs: 0,
  },
  source: 'https://github.com/HaxeFoundation/haxe/archive/refs/tags/{version}.tar.gz',
  sha256: 'a3fc0d66dbbe36c0617079a6e9f09881df0b4485d725e4763ebfc8cd7c932d46',
  build_deps: ['libuv', 'mbedtls', 'neko', 'pcre2', 'zlib'],
  deps: ['libuv', 'mbedtls', 'neko', 'pcre2', 'zlib'],
  phases: {
    configure: `set -e
NPROC="$(nproc)"
SRC_DIR="$(pwd)"
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/haxe-hostbuild-\${TARGET_ARCH}"
rm -rf "\${HOSTBUILD_DIR}"
mkdir -p "\${HOSTBUILD_DIR}/bin" "\${HOSTBUILD_DIR}/ocaml-src" "\${HOSTBUILD_DIR}/neko-src" "\${HOSTBUILD_DIR}/neko-build"

# Fetch and unpack haxelib submodule (build.ts does not clone git submodules)
HAXELIB_TAR="\${TMPDIR:-/tmp}/haxelib-${HAXELIB_COMMIT}.tar.gz"
if [ ! -f "\${HAXELIB_TAR}" ]; then
  curl -fsSL -o "\${HAXELIB_TAR}" "https://github.com/HaxeFoundation/haxelib/archive/${HAXELIB_COMMIT}.tar.gz"
fi
echo "${HAXELIB_SHA256}  \${HAXELIB_TAR}" | sha256sum -c -
rm -rf extra/haxelib_src
mkdir -p extra/haxelib_src
tar -xf "\${HAXELIB_TAR}" -C extra/haxelib_src --strip-components=1

# Fetch nested hx3compat submodule required by haxelib client.hxml
HX3COMPAT_TAR="\${TMPDIR:-/tmp}/hx3compat-${HX3COMPAT_COMMIT}.tar.gz"
if [ ! -f "\${HX3COMPAT_TAR}" ]; then
  curl -fsSL -o "\${HX3COMPAT_TAR}" "https://github.com/HaxeFoundation/hx3compat/archive/${HX3COMPAT_COMMIT}.tar.gz"
fi
echo "${HX3COMPAT_SHA256}  \${HX3COMPAT_TAR}" | sha256sum -c -
rm -rf extra/haxelib_src/hx3compat
mkdir -p extra/haxelib_src/hx3compat
tar -xf "\${HX3COMPAT_TAR}" -C extra/haxelib_src/hx3compat --strip-components=1

# Apply Termux prefix fixes to haxelib (from haxelib-termux-prefix.patch)
sed -i \\
  -e "s|\\"/etc/.haxelib\\"|\\"\${PREFIX}/etc/.haxelib\\"|g" \\
  -e "s|\\"/usr/share/haxe\\"|\\"\${PREFIX}/share/haxe\\"|g" \\
  -e "s|'/usr/share/haxe/|'\${PREFIX}/share/haxe/|g" \\
  -e "s|'/usr/lib/haxe/|'\${PREFIX}/lib/haxe/|g" \\
  extra/haxelib_src/src/haxelib/client/Main.hx
sed -i \\
  -e "s|\\"/etc/.haxelib\\"|\\"\${PREFIX}/etc/.haxelib\\"|g" \\
  -e "s|\\"/usr/lib/haxe/\\"|\\"\${PREFIX}/lib/haxe/\\"|g" \\
  extra/haxelib_src/src/legacyhaxelib/Main.hx

# Build host neko (needed for nekotools boot)
NEKO_TAR="\${TMPDIR:-/tmp}/neko-${NEKO_VERSION_TAG}.tar.gz"
if [ ! -f "\${NEKO_TAR}" ]; then
  curl -fsSL -o "\${NEKO_TAR}" "https://github.com/HaxeFoundation/neko/archive/refs/tags/${NEKO_VERSION_TAG}.tar.gz"
fi
echo "${NEKO_SHA256}  \${NEKO_TAR}" | sha256sum -c -
tar -xf "\${NEKO_TAR}" -C "\${HOSTBUILD_DIR}/neko-src" --strip-components=1

(
  cd "\${HOSTBUILD_DIR}/neko-build"
  unset DESTDIR CC CXX CFLAGS CXXFLAGS LDFLAGS CPPFLAGS AR RANLIB STRIP PKG_CONFIG_PATH PKG_CONFIG_LIBDIR
  export PATH="/usr/bin:/bin:/usr/local/bin"
  cmake -G Ninja "\${HOSTBUILD_DIR}/neko-src" \\
    -DCMAKE_BUILD_TYPE=Release \\
    -DSTATIC_DEPS=BoehmGC \\
    -DWITH_APACHE=OFF \\
    -DWITH_MYSQL=OFF \\
    -DWITH_SQLITE=OFF \\
    -DWITH_SSL=OFF \\
    -DWITH_UI=OFF \\
    -DWITH_REGEXP=OFF \\
    -DRUN_LDCONFIG=OFF
  cmake --build . -j"\${NPROC}"
)

# Build host + cross OCaml via shared Termux-style helper (reads version/sha256 from pkg/ocaml/recipe.ts)
. "\${REPO_ROOT:-.}/scripts/setup/ocaml.sh"
repoexe_setup_ocaml "\${HOSTBUILD_DIR}" "\${TARGET_ARCH:-aarch64}"

# Build host pcre2 (required by camlp5 8.05+ via opam pcre2 binding; not in builder image)
PCRE2_TAR="\${TMPDIR:-/tmp}/pcre2-${PCRE2_VERSION}.tar.gz"
if [ ! -f "\${PCRE2_TAR}" ]; then
  curl -fsSL -o "\${PCRE2_TAR}" "https://github.com/PCRE2Project/pcre2/releases/download/pcre2-${PCRE2_VERSION}/pcre2-${PCRE2_VERSION}.tar.gz"
fi
echo "${PCRE2_SHA256}  \${PCRE2_TAR}" | sha256sum -c -
mkdir -p "\${HOSTBUILD_DIR}/pcre2-src" "\${HOSTBUILD_DIR}/pcre2-build"
tar -xf "\${PCRE2_TAR}" -C "\${HOSTBUILD_DIR}/pcre2-src" --strip-components=1
(
  cd "\${HOSTBUILD_DIR}/pcre2-build"
  unset DESTDIR CC CXX CFLAGS CXXFLAGS LDFLAGS CPPFLAGS AR RANLIB STRIP PKG_CONFIG_PATH PKG_CONFIG_LIBDIR
  export PATH="/usr/bin:/bin:/usr/local/bin"
  cmake -G Ninja "\${HOSTBUILD_DIR}/pcre2-src" \\
    -DCMAKE_BUILD_TYPE=Release \\
    -DCMAKE_INSTALL_PREFIX="\${HOSTBUILD_DIR}/host-pcre2" \\
    -DBUILD_SHARED_LIBS=OFF \\
    -DCMAKE_POSITION_INDEPENDENT_CODE=ON \\
    -DPCRE2_BUILD_TESTS=OFF \\
    -DPCRE2_BUILD_PCRE2GREP=OFF
  cmake --build . -j"\${NPROC}"
  cmake --install .
)

# Install host opam binary and OCaml dependencies directly (bypassing dune < 3.16 pin in haxe.opam)
curl -fsSL -o "\${HOSTBUILD_DIR}/bin/opam" "https://github.com/ocaml/opam/releases/download/${OPAM_VERSION}/opam-${OPAM_VERSION}-x86_64-linux"
echo "${OPAM_SHA256}  \${HOSTBUILD_DIR}/bin/opam" | sha256sum -c -
chmod 755 "\${HOSTBUILD_DIR}/bin/opam"

export OPAMROOT="\${HOSTBUILD_DIR}/opam"
export PATH="\${HOSTBUILD_DIR}/bin:\${HOSTBUILD_DIR}/host-ocaml/bin:\${PATH}"
(
  unset DESTDIR CC CXX CFLAGS CXXFLAGS LDFLAGS CPPFLAGS AR RANLIB STRIP PKG_CONFIG_LIBDIR
  export PKG_CONFIG_PATH="\${HOSTBUILD_DIR}/host-pcre2/lib/pkgconfig"
  opam init --yes --disable-sandboxing --compiler=ocaml-system
  eval "$(opam env)"
  opam install --yes --no-depexts pcre2
  eval "$(opam env)"
  export CAML_LD_LIBRARY_PATH="$(opam var lib)/stublibs\${CAML_LD_LIBRARY_PATH:+:\${CAML_LD_LIBRARY_PATH}}"
  opam install --yes --no-depexts dune ocamlfind sedlex dune-configurator extlib camlp5 ctypes.0.24.0
  repoexe_write_findlib_host_path "\${HOSTBUILD_DIR}" "$(opam var lib)"
)

# Download prebuilt host haxe binary (used only to compile haxelib client.hxml to bytecode run.n)
HOST_HAXE_TAR="\${TMPDIR:-/tmp}/haxe-4.3.7-linux64.tar.gz"
if [ ! -f "\${HOST_HAXE_TAR}" ]; then
  curl -fsSL -o "\${HOST_HAXE_TAR}" "https://github.com/HaxeFoundation/haxe/releases/download/4.3.7/haxe-4.3.7-linux64.tar.gz"
fi
echo "${HOST_HAXE_SHA256}  \${HOST_HAXE_TAR}" | sha256sum -c -
mkdir -p "\${HOSTBUILD_DIR}/host-haxe"
tar -xf "\${HOST_HAXE_TAR}" -C "\${HOSTBUILD_DIR}/host-haxe" --strip-components=1
`,
    make: `set -e
NPROC="$(nproc)"
SRC_DIR="$(pwd)"
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/haxe-hostbuild-\${TARGET_ARCH}"
export OPAMROOT="\${HOSTBUILD_DIR}/opam"
export PATH="\${HOSTBUILD_DIR}/bin:\${HOSTBUILD_DIR}/host-ocaml/bin:\${PATH}"

# 1. Build prebuild.exe on host to generate lib.sexp and version.ml
(
  unset DESTDIR CC CXX CFLAGS CXXFLAGS LDFLAGS CPPFLAGS AR RANLIB STRIP PKG_CONFIG_PATH PKG_CONFIG_LIBDIR
  eval "$(opam env)"
  dune build --workspace dune-workspace.dev src-prebuild/prebuild.exe
  _build/default/src-prebuild/prebuild.exe version 0 release 4.3.7 > src/compiler/version.ml
)

# 2. Cross-compile haxe OCaml library deps for Android target using dune -x android
export OCAMLFIND_CONF="\${HOSTBUILD_DIR}/findlib.conf"
export CC="\${HOSTBUILD_DIR}/cross-bin/ocaml-cc"
export CXX="\${CXX_BIN}"
export AR="\${AR_BIN}"
export RANLIB="\${RANLIB_BIN}"

eval "$(opam env)"
export CAML_LD_LIBRARY_PATH="$(opam var lib)/stublibs\${CAML_LD_LIBRARY_PATH:+:\${CAML_LD_LIBRARY_PATH}}"
mkdir -p "\${HOSTBUILD_DIR}/deps-src"
for pkg in seq.0.3.1 stdlib-shims camlp-streams xml-light extlib ptmap sha integers ctypes.0.24.0 luv.0.5.13 gen sedlex; do
  name="\${pkg%%.*}"
  rm -rf "\${HOSTBUILD_DIR}/deps-src/\${name}"
  opam source "\${pkg}" --dir="\${HOSTBUILD_DIR}/deps-src/\${name}"
done

# Build only the sedlex target runtime library (sedlex.ppx runs on host and pulls in ppxlib)
rm -rf "\${HOSTBUILD_DIR}/deps-src/sedlex/src/syntax" \\
  "\${HOSTBUILD_DIR}/deps-src/sedlex/src/compiler" \\
  "\${HOSTBUILD_DIR}/deps-src/sedlex/src/generator" \\
  "\${HOSTBUILD_DIR}/deps-src/sedlex/test" \\
  "\${HOSTBUILD_DIR}/deps-src/sedlex/examples"
cat > "\${HOSTBUILD_DIR}/deps-src/sedlex/dune-project" <<'SEDLEXEOF'
(lang dune 3.0)
(package (name sedlex))
SEDLEXEOF

export PKG_CONFIG_PATH="\${PREFIX}/lib/pkgconfig"
export LUV_USE_SYSTEM_LIBUV=yes
for name in seq stdlib-shims camlp-streams xml-light extlib ptmap sha integers ctypes luv gen sedlex; do
  (
    cd "\${HOSTBUILD_DIR}/deps-src/\${name}"
    echo "=== [haxe-dep] \${name} ==="
    if [ "\${name}" = luv ]; then
      awk -v pfx="\${PREFIX}" '
        /"-luv"/ {
          print "    (if Filename.basename (List.assoc \\"standard_library\\" Jbuild_plugin.V1.ocamlc_config) = \\"cross-lib\\" then \\"-L" pfx "/lib -luv\\" else \\"\\"),"
          getline; print "    \\"(include_dirs vendor/libuv/include)\\","
          getline; print "    \\"-I vendor/libuv/include\\","
          next
        }
        { print }
      ' src/c/dune > src/c/dune.tmp && mv src/c/dune.tmp src/c/dune
      sed -i 's|int status, char \\*hostname, char \\*service|int status, const char *hostname, const char *service|' src/c/helpers.h src/c/helpers.c
    fi
    if [ "\${name}" = ctypes ]; then
      dune build --profile=release --only-packages ctypes -x android -j"\${NPROC}" @_build/default.android/install
      rm -rf "\${HOSTBUILD_DIR}/cross-lib/ctypes"
      cp -rL _build/install/default.android/lib/ctypes "\${HOSTBUILD_DIR}/cross-lib/"
    else
      dune build --profile=release -x android -j"\${NPROC}" @_build/default.android/install
      for _d in _build/install/default.android/lib/*; do
        [ -d "\${_d}" ] || continue
        rm -rf "\${HOSTBUILD_DIR}/cross-lib/\${_d##*/}"
        cp -rL "\${_d}" "\${HOSTBUILD_DIR}/cross-lib/"
      done
    fi
  )
done

# Build standalone host sedlex.ppx driver (runs natively on host during cross-compilation)
(
  unset OCAMLFIND_CONF DESTDIR CC CXX CFLAGS CXXFLAGS LDFLAGS CPPFLAGS AR RANLIB STRIP PKG_CONFIG_PATH PKG_CONFIG_LIBDIR
  eval "$(opam env)"
  mkdir -p "\${HOSTBUILD_DIR}/sedlex-ppx-driver"
  cd "\${HOSTBUILD_DIR}/sedlex-ppx-driver"
  printf '(lang dune 3.0)\\n' > dune-project
  printf '(executable (name driver) (libraries sedlex.ppx ppxlib))\\n' > dune
  printf 'let () = Ppxlib.Driver.standalone ()\\n' > driver.ml
  dune build --profile=release -j"\${NPROC}" driver.exe
  cp -f _build/default/driver.exe "\${HOSTBUILD_DIR}/bin/sedlex-ppx"
)
chmod 755 "\${HOSTBUILD_DIR}/bin/sedlex-ppx"

# Point Haxe's two sedlex.ppx sites at the host standalone driver + explicit target sedlex runtime lib
sed -i \\
  -e "s|(pps sedlex.ppx)|(action (run \${HOSTBUILD_DIR}/bin/sedlex-ppx %{input-file}))|" \\
  -e "s|^\\([[:space:]]*\\)luv$|\\1luv sedlex|" \\
  src/dune
sed -i \\
  -e "s|(preprocess (pps sedlex.ppx))|(preprocess (action (run \${HOSTBUILD_DIR}/bin/sedlex-ppx %{input-file})))\\n\\t(libraries sedlex)|" \\
  libs/json/dune

# 3. Cross-compile target haxe binary
_build/default/src-prebuild/prebuild.exe libparams \\
  -cclib -L"\${PREFIX}/lib" \\
  -cclib -lpcre2-8 -cclib -lz -cclib -lmbedtls -cclib -lmbedx509 -cclib -lmbedcrypto -cclib -luv \\
  > lib.sexp
dune build --workspace dune-workspace.dev --profile=release -x android -j"\${NPROC}" _build/default.android/src/haxe.exe
cp -f _build/default.android/src/haxe.exe ./haxe

# 4. Build haxelib bytecode using host haxe + host nekotools, then link run.c for target
(
  cd "\${SRC_DIR}/extra/haxelib_src"
  HAXE_STD_PATH="\${SRC_DIR}/std" "\${HOSTBUILD_DIR}/host-haxe/haxe" client.hxml
  NEKOPATH="\${HOSTBUILD_DIR}/neko-build/bin" "\${HOSTBUILD_DIR}/neko-build/bin/nekotools" boot -c run.n
)
\${CC_BIN} \${CFLAGS:-} \${LDFLAGS:-} -I"\${PREFIX}/include" "\${SRC_DIR}/extra/haxelib_src/run.c" \\
  -o ./haxelib -L"\${PREFIX}/lib" -Wl,-rpath="\${PREFIX}/lib" -lneko
`,
    install: `set -e
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/haxe-hostbuild-\${TARGET_ARCH}"
install -Dm755 ./haxe "\${DESTDIR}\${PREFIX}/bin/haxe"
install -Dm755 ./haxelib "\${DESTDIR}\${PREFIX}/bin/haxelib"
mkdir -p "\${DESTDIR}\${PREFIX}/share/haxe/std"
cp -r std/* "\${DESTDIR}\${PREFIX}/share/haxe/std/"
rm -rf "\${HOSTBUILD_DIR}"
`,
    test: elfTest('haxe'),
  },
});
