import { defineRecipe, elfTest } from '@core/types.ts';

const OCAML_VERSION = '5.5.2';
const OCAML_SHA256 = 'bb3ffef5e4fce4f04915b9f254f570663311e1f227fd669aa87a5ef7de9a1523';

export default defineRecipe({
  name: 'unison',
  version: '2.54.0',
  arch: ['aarch64', 'x86_64'],
  section: 'net',
  interface: 'cli',
  description: 'A file-synchronization tool for Unix and Windows',
  license: 'GPL-3.0-or-later',
  homepage: 'https://www.cis.upenn.edu/~bcpierce/unison/',
  maintainer: '@SjnExe',
  build_system: 'custom',
  heavy_build: true,
  suggests: ['openssh'],
  source: 'https://github.com/bcpierce00/unison/archive/refs/tags/v{version}.tar.gz',
  sha256: '0f14154611a2dfebb8c229be85ceda29a750eace4fb75d06e0d43fe5b58a6e87',
  phases: {
    configure: `set -e
NPROC="$(nproc)"
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/unison-hostbuild-\${TARGET_ARCH}"
rm -rf "\${HOSTBUILD_DIR}"
mkdir -p "\${HOSTBUILD_DIR}/host-src" "\${HOSTBUILD_DIR}/cross-src"

OCAML_TAR="\${TMPDIR:-/tmp}/ocaml-${OCAML_VERSION}.tar.gz"
if [ ! -f "\${OCAML_TAR}" ]; then
  curl -fsSL -o "\${OCAML_TAR}" "https://github.com/ocaml/ocaml/releases/download/${OCAML_VERSION}/ocaml-${OCAML_VERSION}.tar.gz"
fi
echo "${OCAML_SHA256}  \${OCAML_TAR}" | sha256sum -c -
tar -xf "\${OCAML_TAR}" -C "\${HOSTBUILD_DIR}/host-src" --strip-components=1

(
  cd "\${HOSTBUILD_DIR}/host-src"
  unset DESTDIR CFLAGS CXXFLAGS LDFLAGS CPPFLAGS CC CXX AR RANLIB STRIP AS ASPP
  export PATH="/usr/bin:/bin:/usr/local/bin"
  ./configure \\
    --prefix="\${HOSTBUILD_DIR}/host-ocaml" \\
    --disable-ocamldoc \\
    --without-zstd
  make -j"\${NPROC}"
  make install
)

tar -xf "\${OCAML_TAR}" -C "\${HOSTBUILD_DIR}/cross-src" --strip-components=1

case "\${TARGET_ARCH:-aarch64}" in
  aarch64|arm64) HOST_TRIPLE="aarch64-linux-android" ;;
  x86_64) HOST_TRIPLE="x86_64-linux-android" ;;
  *) echo "Unsupported TARGET_ARCH: \${TARGET_ARCH}" >&2; exit 1 ;;
esac

(
  cd "\${HOSTBUILD_DIR}/cross-src"
  export PATH="\${HOSTBUILD_DIR}/host-ocaml/bin:\${PATH}"
  export CC="\${CC_BIN}"
  export AS="\${CC_BIN} -c"
  export ASPP="\${CC_BIN} -c"
  export AR="\${AR_BIN}"
  export RANLIB="\${RANLIB_BIN}"
  export STRIP="\${STRIP_BIN}"
  export LDFLAGS="\${LDFLAGS:-} -lm"
  BUILD_TRIPLE="$(gcc -dumpmachine)"
  ./configure \\
    --prefix="\${PREFIX}" \\
    --build="\${BUILD_TRIPLE}" \\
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
for bin in ocamlc.opt ocamlopt.opt tools/ocamldep.opt; do
  cp "\${HOSTBUILD_DIR}/cross-src/\${bin}" "\${HOSTBUILD_DIR}/cross-bin/\${bin##*/}"
done
cp "\${HOSTBUILD_DIR}/cross-src/tools/ocamlmklib" "\${HOSTBUILD_DIR}/cross-bin/ocamlmklib.bin"
for bin in ocaml ocamllex ocamlyacc ocamlrun; do
  ln -sf "\${HOSTBUILD_DIR}/host-ocaml/bin/\${bin}" "\${HOSTBUILD_DIR}/cross-bin/\${bin}"
done

mkdir -p "\${HOSTBUILD_DIR}/cross-lib/unix" \\
  "\${HOSTBUILD_DIR}/cross-lib/str" \\
  "\${HOSTBUILD_DIR}/cross-lib/caml"
cp "\${HOSTBUILD_DIR}/cross-src/stdlib/"*.cmi "\${HOSTBUILD_DIR}/cross-src/stdlib/"*.cma \\
  "\${HOSTBUILD_DIR}/cross-src/stdlib/"*.cmxa "\${HOSTBUILD_DIR}/cross-src/stdlib/"*.cmx \\
  "\${HOSTBUILD_DIR}/cross-src/stdlib/"*.a "\${HOSTBUILD_DIR}/cross-src/stdlib/"*.o \\
  "\${HOSTBUILD_DIR}/cross-lib/"
cp "\${HOSTBUILD_DIR}/cross-src/runtime/"*.a "\${HOSTBUILD_DIR}/cross-lib/"
cp "\${HOSTBUILD_DIR}/cross-src/runtime/caml/"*.h "\${HOSTBUILD_DIR}/cross-src/runtime/caml/"*.tbl \\
  "\${HOSTBUILD_DIR}/cross-lib/caml/"
find "\${HOSTBUILD_DIR}/cross-src/otherlibs" -name '*.h' -exec cp {} "\${HOSTBUILD_DIR}/cross-lib/caml/" \\;
cp "\${HOSTBUILD_DIR}/cross-src/otherlibs/unix/"*.cmi "\${HOSTBUILD_DIR}/cross-src/otherlibs/unix/"*.cma \\
  "\${HOSTBUILD_DIR}/cross-src/otherlibs/unix/"*.cmxa "\${HOSTBUILD_DIR}/cross-src/otherlibs/unix/"*.cmx \\
  "\${HOSTBUILD_DIR}/cross-src/otherlibs/unix/"*.a "\${HOSTBUILD_DIR}/cross-lib/unix/"
cp "\${HOSTBUILD_DIR}/cross-src/otherlibs/str/"*.cmi "\${HOSTBUILD_DIR}/cross-src/otherlibs/str/"*.cma \\
  "\${HOSTBUILD_DIR}/cross-src/otherlibs/str/"*.cmxa "\${HOSTBUILD_DIR}/cross-src/otherlibs/str/"*.cmx \\
  "\${HOSTBUILD_DIR}/cross-src/otherlibs/str/"*.a "\${HOSTBUILD_DIR}/cross-lib/str/"
cp "\${HOSTBUILD_DIR}/cross-src/otherlibs/unix/"lib*.a "\${HOSTBUILD_DIR}/cross-lib/"
cp "\${HOSTBUILD_DIR}/cross-src/otherlibs/str/"lib*.a "\${HOSTBUILD_DIR}/cross-lib/"

mkdir -p "\${HOSTBUILD_DIR}/compat-lib"
printf 'INPUT(-lc)\\n' > "\${HOSTBUILD_DIR}/compat-lib/libutil.so"
printf 'INPUT(-lc)\\n' > "\${HOSTBUILD_DIR}/compat-lib/libutil.a"

for tool in ocamlc ocamlopt; do
  cat > "\${HOSTBUILD_DIR}/cross-bin/\${tool}" <<EOF
#!/bin/sh
OCAMLLIB="\${HOSTBUILD_DIR}/cross-lib" exec "\${HOSTBUILD_DIR}/cross-bin/\${tool}.opt" -ccopt "-L\${HOSTBUILD_DIR}/compat-lib" "\\$@"
EOF
  chmod 755 "\${HOSTBUILD_DIR}/cross-bin/\${tool}"
done
cat > "\${HOSTBUILD_DIR}/cross-bin/ocamldep" <<EOF
#!/bin/sh
OCAMLLIB="\${HOSTBUILD_DIR}/cross-lib" exec "\${HOSTBUILD_DIR}/cross-bin/ocamldep.opt" "\\$@"
EOF
chmod 755 "\${HOSTBUILD_DIR}/cross-bin/ocamldep"
cat > "\${HOSTBUILD_DIR}/cross-bin/ocamlmklib" <<EOF
#!/bin/sh
OCAMLLIB="\${HOSTBUILD_DIR}/cross-lib" exec "\${HOSTBUILD_DIR}/cross-bin/ocamlmklib.bin" "\\$@"
EOF
chmod 755 "\${HOSTBUILD_DIR}/cross-bin/ocamlmklib"
`,
    make: `set -e
NPROC="$(nproc)"
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/unison-hostbuild-\${TARGET_ARCH}"
export PATH="\${HOSTBUILD_DIR}/cross-bin:\${HOSTBUILD_DIR}/host-ocaml/bin:\${PATH}"
export OCAMLC="\${HOSTBUILD_DIR}/cross-bin/ocamlc"
export OCAMLOPT="\${HOSTBUILD_DIR}/cross-bin/ocamlopt"
make -C src NATIVE=true tui fsmonitor -j"\${NPROC}"
`,
    install: `set -e
HOSTBUILD_DIR="\${TMPDIR:-/tmp}/unison-hostbuild-\${TARGET_ARCH}"
install -Dm755 src/unison "\${DESTDIR}\${PREFIX}/bin/unison"
install -Dm755 src/unison-fsmonitor "\${DESTDIR}\${PREFIX}/bin/unison-fsmonitor"
rm -rf "\${HOSTBUILD_DIR}"
`,
    test: elfTest('unison'),
  },
});
