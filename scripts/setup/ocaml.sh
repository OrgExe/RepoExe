#!/bin/sh
# Termux-style reusable OCaml + cross-OCaml setup helper for RepoExe recipes.
# Automatically reads OCAML_VERSION and OCAML_SHA256 from pkg/ocaml/build.sh
# (unless already set via environment) so version bumps propagate with no edits.
#
# Narrow caching:
#   When REPOEXE_OCAML_CACHE_DIR (default: <repo_root>/.ocaml-cache) is writable
#   and REPOEXE_OCAML_NO_CACHE is unset, host-ocaml is built directly at the
#   canonical prefix <cache_dir>/host-ocaml-<ver> (avoiding relocation issues)
#   and cross-bin/cross-lib raw artifacts are cached under
#   <cache_dir>/cross-<ver>-<arch>. Per-recipe wrappers and findlib.conf are
#   always regenerated inside <hostbuild_dir>.
#
# Usage:
#   . "${REPO_ROOT:-.}/scripts/setup/ocaml.sh"
#   repoexe_setup_ocaml "<hostbuild_dir>" [target_arch]

repoexe_resolve_ocaml_meta() {
  _repo_root="${REPO_ROOT:-$(pwd)}"
  if [ -z "${OCAML_VERSION:-}" ] || [ -z "${OCAML_SHA256:-}" ]; then
    _build_sh="${_repo_root}/pkg/ocaml/build.sh"
    _ver="$(sed -n 's/^[[:space:]]*TERMUX_PKG_VERSION="\?\([^"]*\)"\?.*/\1/p' "${_build_sh}" | head -n1)"
    _sha="$(sed -n 's/^[[:space:]]*TERMUX_PKG_SHA256="\?\([^"]*\)"\?.*/\1/p' "${_build_sh}" | head -n1)"
    OCAML_VERSION="${OCAML_VERSION:-${_ver}}"
    OCAML_SHA256="${OCAML_SHA256:-${_sha}}"
    export OCAML_VERSION OCAML_SHA256
  fi
}

repoexe_fetch_ocaml_src() {
  _hb_dir="$1"
  mkdir -p "${_hb_dir}/ocaml-src"
  _ocaml_tar="${TMPDIR:-/tmp}/ocaml-${OCAML_VERSION}.tar.gz"
  if [ ! -f "${_ocaml_tar}" ]; then
    curl -fsSL -o "${_ocaml_tar}" \
      "https://github.com/ocaml/ocaml/releases/download/${OCAML_VERSION}/ocaml-${OCAML_VERSION}.tar.gz"
  fi
  echo "${OCAML_SHA256}  ${_ocaml_tar}" | sha256sum -c -
  rm -rf "${_hb_dir}/ocaml-src"
  mkdir -p "${_hb_dir}/ocaml-src"
  tar -xf "${_ocaml_tar}" -C "${_hb_dir}/ocaml-src" --strip-components=1
}

repoexe_write_ocaml_wrappers() {
  _hb_dir="$1"
  _cc_wrapper="${2:-${_hb_dir}/cross-bin/ocaml-cc}"

  mkdir -p "${_hb_dir}/cross-bin" "$(dirname "${_cc_wrapper}")"
  cat >"${_cc_wrapper}" <<EOF
#!/bin/sh
exec "${CC_BIN}" -I"${PREFIX}/include" "\$@"
EOF
  chmod 755 "${_cc_wrapper}"

  if [ "${_cc_wrapper}" != "${_hb_dir}/cross-bin/ocaml-cc" ]; then
    ln -sf "${_cc_wrapper}" "${_hb_dir}/cross-bin/ocaml-cc"
  fi

  sed -i \
    -e "s|^CC=.*|CC=${_cc_wrapper}|" \
    -e "s|^BYTECODE_C_COMPILER=.*|BYTECODE_C_COMPILER=${_cc_wrapper}|" \
    -e "s|^NATIVE_C_COMPILER=.*|NATIVE_C_COMPILER=${_cc_wrapper}|" \
    "${_hb_dir}/cross-lib/Makefile.config"

  for _bin in ocaml ocamllex ocamlyacc ocamlrun; do
    ln -sf "${_hb_dir}/host-ocaml/bin/${_bin}" "${_hb_dir}/cross-bin/${_bin}"
  done

  for _tool in ocamlc ocamlopt ocamldep ocamlobjinfo; do
    cat >"${_hb_dir}/cross-bin/${_tool}" <<EOF
#!/bin/sh
OCAMLLIB="${_hb_dir}/cross-lib" exec "${_hb_dir}/cross-bin/${_tool}.opt" "\$@"
EOF
    chmod 755 "${_hb_dir}/cross-bin/${_tool}"
  done
  cat >"${_hb_dir}/cross-bin/ocamlmklib" <<EOF
#!/bin/sh
OCAMLLIB="${_hb_dir}/cross-lib" exec "${_hb_dir}/cross-bin/ocamlmklib.bin" "\$@"
EOF
  chmod 755 "${_hb_dir}/cross-bin/ocamlmklib"

  cat >"${_hb_dir}/findlib.conf" <<EOF
ocamlc = "${_hb_dir}/host-ocaml/bin/ocamlc"
ocamlopt = "${_hb_dir}/host-ocaml/bin/ocamlopt"
ocamldep = "${_hb_dir}/host-ocaml/bin/ocamldep"
ocamlmklib = "${_hb_dir}/host-ocaml/bin/ocamlmklib"
ocamlobjinfo = "${_hb_dir}/host-ocaml/bin/ocamlobjinfo"
ocamlc(android) = "${_hb_dir}/cross-bin/ocamlc"
ocamlopt(android) = "${_hb_dir}/cross-bin/ocamlopt"
ocamldep(android) = "${_hb_dir}/cross-bin/ocamldep"
ocamlmklib(android) = "${_hb_dir}/cross-bin/ocamlmklib"
ocamlobjinfo(android) = "${_hb_dir}/cross-bin/ocamlobjinfo"
path(android) = "${_hb_dir}/cross-lib"
destdir(android) = "${_hb_dir}/cross-lib"
stdlib(android) = "${_hb_dir}/cross-lib"
EOF
}

repoexe_setup_ocaml() {
  _hb_dir="$1"
  _target_arch="${2:-}"
  _nproc="$(nproc)"
  _repo_root="${REPO_ROOT:-$(pwd)}"
  repoexe_resolve_ocaml_meta

  _use_cache=0
  _cache_dir="${REPOEXE_OCAML_CACHE_DIR:-${_repo_root}/.ocaml-cache}"
  if [ -z "${REPOEXE_OCAML_NO_CACHE:-}" ]; then
    if mkdir -p "${_cache_dir}" 2>/dev/null && [ -w "${_cache_dir}" ]; then
      _use_cache=1
    fi
  fi

  _src_ready=0
  if [ "${_use_cache}" -eq 1 ]; then
    _host_prefix="${_cache_dir}/host-ocaml-${OCAML_VERSION}"
  else
    _host_prefix="${_hb_dir}/host-ocaml"
  fi

  # 1. Host OCaml (cached at canonical prefix to avoid embedded-path issues)
  if [ "${_use_cache}" -eq 1 ] && [ -x "${_host_prefix}/bin/ocamlc" ] && [ -x "${_host_prefix}/bin/ocamlopt" ]; then
    echo "repoexe_setup_ocaml: reusing cached host OCaml ${OCAML_VERSION}"
    ln -sfn "${_host_prefix}" "${_hb_dir}/host-ocaml"
  else
    repoexe_fetch_ocaml_src "${_hb_dir}"
    _src_ready=1
    rm -rf "${_host_prefix}"
    (
      cd "${_hb_dir}/ocaml-src" || exit 1
      unset DESTDIR CFLAGS CXXFLAGS LDFLAGS CPPFLAGS CC CXX AR RANLIB STRIP AS ASPP
      # shellcheck disable=SC2030
      export PATH="/usr/bin:/bin:/usr/local/bin"
      ./configure \
        --prefix="${_host_prefix}" \
        --disable-ocamldoc \
        --without-zstd
      make -j"${_nproc}"
      make install
    )
    if [ "${_use_cache}" -eq 1 ]; then
      ln -sfn "${_host_prefix}" "${_hb_dir}/host-ocaml"
    fi
  fi

  if [ -z "${_target_arch}" ]; then
    return 0
  fi

  case "${_target_arch}" in
    aarch64 | arm64) _host_triple="aarch64-linux-android"; _norm_arch="aarch64" ;;
    x86_64) _host_triple="x86_64-linux-android"; _norm_arch="x86_64" ;;
    *)
      echo "Unsupported TARGET_ARCH: ${_target_arch}" >&2
      return 1
      ;;
  esac

  _cross_cache="${_cache_dir}/cross-${OCAML_VERSION}-${_norm_arch}"
  if [ "${_use_cache}" -eq 1 ]; then
    _cc_wrapper="${_cross_cache}/ocaml-cc"
  else
    _cc_wrapper="${_hb_dir}/cross-bin/ocaml-cc"
  fi

  # 2. Cross OCaml (cached raw cross-bin binaries + cross-lib stdlib)
  if [ "${_use_cache}" -eq 1 ] && [ -f "${_cross_cache}/.complete" ] && [ -x "${_cross_cache}/cross-bin/ocamlc.opt" ] && [ -f "${_cross_cache}/cross-lib/Makefile.config" ]; then
    echo "repoexe_setup_ocaml: reusing cached cross OCaml ${OCAML_VERSION} (${_norm_arch})"
    rm -rf "${_hb_dir}/cross-bin" "${_hb_dir}/cross-lib"
    cp -a "${_cross_cache}/cross-bin" "${_hb_dir}/cross-bin"
    cp -a "${_cross_cache}/cross-lib" "${_hb_dir}/cross-lib"
    _tmp_cc="$(mktemp "${_cross_cache}/ocaml-cc.XXXXXX")" || return 1
    cat >"${_tmp_cc}" <<EOF
#!/bin/sh
exec "${CC_BIN}" -I"${PREFIX}/include" "\$@"
EOF
    chmod 755 "${_tmp_cc}" || {
      rm -f "${_tmp_cc}"
      return 1
    }
    mv -f "${_tmp_cc}" "${_cross_cache}/ocaml-cc" || {
      rm -f "${_tmp_cc}"
      return 1
    }
    repoexe_write_ocaml_wrappers "${_hb_dir}" "${_hb_dir}/cross-bin/ocaml-cc"
    return 0
  fi

  if [ "${_src_ready}" -eq 0 ]; then
    repoexe_fetch_ocaml_src "${_hb_dir}"
  fi

  # Create ocaml-cc wrapper before cross configure so baked-in compiler/linker
  # settings use a recipe-independent path when cached and always pass -I${PREFIX}/include.
  mkdir -p "${_hb_dir}/cross-bin" "$(dirname "${_cc_wrapper}")"
  cat >"${_cc_wrapper}" <<EOF
#!/bin/sh
exec "${CC_BIN}" -I"${PREFIX}/include" "\$@"
EOF
  chmod 755 "${_cc_wrapper}"

  # shellcheck disable=SC2031
  export PATH="${_hb_dir}/host-ocaml/bin:${PATH}"
  rm -rf "${_hb_dir}/cross-src"
  cp -a "${_hb_dir}/ocaml-src" "${_hb_dir}/cross-src"
  (
    cd "${_hb_dir}/cross-src" || exit 1
    make distclean >/dev/null 2>&1 || true
    export CC="${_cc_wrapper}"
    export AS="${CC_BIN} -c"
    export ASPP="${CC_BIN} -c"
    export AR="${AR_BIN}"
    export RANLIB="${RANLIB_BIN}"
    export STRIP="${STRIP_BIN}"
    export LDFLAGS="${LDFLAGS:-} -lm"
    _build_triple="$(gcc -dumpmachine)"
    ./configure \
      --prefix="${PREFIX}" \
      --build="${_build_triple}" \
      --target="${_host_triple}" \
      TARGET_LIBDIR="${PREFIX}/lib/ocaml" \
      --mandir="${PREFIX}/share/man" \
      --disable-ocamldoc \
      --without-zstd \
      PARTIALLD="ld -r" \
      ac_cv_func_getentropy=no \
      ac_cv_func_getlogin_r=no
    make crossopt -j"${_nproc}"
  )

  rm -rf "${_hb_dir}/cross-lib"
  mkdir -p \
    "${_hb_dir}/cross-lib/unix" \
    "${_hb_dir}/cross-lib/str" \
    "${_hb_dir}/cross-lib/dynlink" \
    "${_hb_dir}/cross-lib/threads" \
    "${_hb_dir}/cross-lib/compiler-libs" \
    "${_hb_dir}/cross-lib/caml"

  for _bin in ocamlc.opt ocamlopt.opt tools/ocamldep.opt tools/ocamlobjinfo.opt; do
    cp "${_hb_dir}/cross-src/${_bin}" "${_hb_dir}/cross-bin/${_bin##*/}"
  done
  cp "${_hb_dir}/cross-src/tools/ocamlmklib" "${_hb_dir}/cross-bin/ocamlmklib.bin"

  cp "${_hb_dir}/cross-src/Makefile.config" "${_hb_dir}/cross-lib/"
  cp "${_hb_dir}/cross-src/stdlib/META" "${_hb_dir}/cross-lib/"
  cp "${_hb_dir}/cross-src/stdlib/"*.cmi "${_hb_dir}/cross-src/stdlib/"*.cma \
    "${_hb_dir}/cross-src/stdlib/"*.cmxa "${_hb_dir}/cross-src/stdlib/"*.cmx \
    "${_hb_dir}/cross-src/stdlib/"*.a "${_hb_dir}/cross-src/stdlib/"*.o \
    "${_hb_dir}/cross-lib/"
  cp "${_hb_dir}/cross-src/runtime/"*.a "${_hb_dir}/cross-lib/"
  cp "${_hb_dir}/cross-src/runtime/caml/"*.h "${_hb_dir}/cross-src/runtime/caml/"*.tbl \
    "${_hb_dir}/cross-lib/caml/"
  find "${_hb_dir}/cross-src/otherlibs" -name '*.h' -exec cp {} "${_hb_dir}/cross-lib/caml/" \;
  for _lib in unix str dynlink; do
    cp "${_hb_dir}/cross-src/otherlibs/${_lib}/META" "${_hb_dir}/cross-lib/${_lib}/" 2>/dev/null || true
    cp "${_hb_dir}/cross-src/otherlibs/${_lib}/"*.cmi "${_hb_dir}/cross-src/otherlibs/${_lib}/"*.cma \
      "${_hb_dir}/cross-src/otherlibs/${_lib}/"*.cmxa "${_hb_dir}/cross-src/otherlibs/${_lib}/"*.cmx \
      "${_hb_dir}/cross-src/otherlibs/${_lib}/"*.a "${_hb_dir}/cross-lib/${_lib}/" 2>/dev/null || true
  done
  cp "${_hb_dir}/cross-src/otherlibs/systhreads/META" "${_hb_dir}/cross-lib/threads/" 2>/dev/null || true
  cp "${_hb_dir}/cross-src/otherlibs/systhreads/"*.cmi "${_hb_dir}/cross-src/otherlibs/systhreads/"*.cma \
    "${_hb_dir}/cross-src/otherlibs/systhreads/"*.cmxa "${_hb_dir}/cross-src/otherlibs/systhreads/"*.cmx \
    "${_hb_dir}/cross-src/otherlibs/systhreads/"*.a "${_hb_dir}/cross-lib/threads/" 2>/dev/null || true
  cp "${_hb_dir}/cross-src/otherlibs/unix/"lib*.a "${_hb_dir}/cross-lib/"
  cp "${_hb_dir}/cross-src/otherlibs/str/"lib*.a "${_hb_dir}/cross-lib/"
  cp "${_hb_dir}/cross-src/otherlibs/systhreads/"lib*.a "${_hb_dir}/cross-lib/" 2>/dev/null || true
  cp "${_hb_dir}/cross-src/compilerlibs/META" "${_hb_dir}/cross-lib/compiler-libs/" 2>/dev/null || true
  cp "${_hb_dir}/cross-src/compilerlibs/"*.cma "${_hb_dir}/cross-src/compilerlibs/"*.cmxa \
    "${_hb_dir}/cross-src/compilerlibs/"*.a "${_hb_dir}/cross-lib/compiler-libs/" 2>/dev/null || true
  for _d in utils parsing typing bytecomp file_formats lambda driver toplevel asmcomp toplevel/native middle_end middle_end/closure middle_end/flambda middle_end/flambda/base_types; do
    cp "${_hb_dir}/cross-src/${_d}/"*.cmi "${_hb_dir}/cross-src/${_d}/"*.cmx \
      "${_hb_dir}/cross-lib/compiler-libs/" 2>/dev/null || true
  done
  cp "${_hb_dir}/cross-src/driver/main.o" "${_hb_dir}/cross-src/driver/optmain.o" \
    "${_hb_dir}/cross-src/toplevel/topstart.o" "${_hb_dir}/cross-lib/compiler-libs/" 2>/dev/null || true

  if [ "${_use_cache}" -eq 1 ]; then
    _cross_stage="${_cross_cache}.tmp.$$"
    rm -rf "${_cross_stage}"
    mkdir -p "${_cross_stage}/cross-bin"
    for _bin in ocamlc.opt ocamlopt.opt ocamldep.opt ocamlobjinfo.opt ocamlmklib.bin; do
      cp -a "${_hb_dir}/cross-bin/${_bin}" "${_cross_stage}/cross-bin/"
    done
    cp -a "${_hb_dir}/cross-lib" "${_cross_stage}/cross-lib"
    touch "${_cross_stage}/.complete"
    rm -rf "${_cross_cache}"
    mv "${_cross_stage}" "${_cross_cache}"
  fi

  repoexe_write_ocaml_wrappers "${_hb_dir}" "${_cc_wrapper}"
}

# Append unqualified host opam library path to findlib.conf so Dune's native
# context keeps finding host packages (e.g. sedlex.ppx, dune-configurator) when
# OCAMLFIND_CONF is exported for cross-compilation.
repoexe_write_findlib_host_path() {
  _hb_dir="$1"
  _host_lib="$2"
  printf 'path = "%s"\n' "${_host_lib}" >>"${_hb_dir}/findlib.conf"
}
