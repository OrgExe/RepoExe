#!/bin/sh
# Termux-style reusable host OPAM setup helper for RepoExe recipes.
# Downloads the pinned upstream prebuilt opam binary (x86_64-linux) instead of
# compiling opam from source.
#
# Usage:
#   . "${REPO_ROOT:-.}/scripts/setup/opam.sh"
#   repoexe_setup_opam "<dest_bin_dir>"
#
# Overrides:
#   OPAM_VERSION, OPAM_SHA256

repoexe_setup_opam() {
  _dest_dir="$1"
  _ver="${OPAM_VERSION:-2.6.1}"
  _sha="${OPAM_SHA256:-}"

  if [ -z "${_sha}" ]; then
    case "${_ver}" in
      2.6.1) _sha="b533d393a6967150d6ef41cb3d71e147e93ecbabeb59e921aa412c0ae79ebe3d" ;;
      *)
        echo "repoexe_setup_opam: no pinned SHA-256 for opam ${_ver}; set OPAM_SHA256" >&2
        return 1
        ;;
    esac
  fi

  mkdir -p "${_dest_dir}"
  _cached_bin="${TMPDIR:-/tmp}/opam-${_ver}-x86_64-linux"
  if [ ! -f "${_cached_bin}" ]; then
    curl -fsSL -o "${_cached_bin}" \
      "https://github.com/ocaml/opam/releases/download/${_ver}/opam-${_ver}-x86_64-linux"
  fi
  echo "${_sha}  ${_cached_bin}" | sha256sum -c -
  cp -f "${_cached_bin}" "${_dest_dir}/opam"
  chmod 755 "${_dest_dir}/opam"
}
