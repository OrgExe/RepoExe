#!/bin/sh
# Termux-style reusable host OPAM setup helper for RepoExe recipes.
# Downloads the pinned upstream prebuilt opam binary (x86_64-linux) instead of
# compiling opam from source. Automatically reads OPAM_VERSION from
# pkg/opam/build.sh (unless already set via environment).
#
# Usage:
#   . "${REPO_ROOT:-.}/scripts/setup/opam.sh"
#   repoexe_setup_opam "<dest_bin_dir>" [--init-root]
#
# Overrides:
#   OPAM_VERSION, OPAM_SHA256, REPOEXE_OPAM_CACHE_DIR, REPOEXE_OPAM_NO_CACHE

repoexe_resolve_opam_meta() {
  _repo_root="${REPO_ROOT:-$(pwd)}"
  if [ -z "${OPAM_VERSION:-}" ]; then
    _ver="$(sed -n 's/^[[:space:]]*TERMUX_PKG_VERSION="\?\([^"]*\)"\?.*/\1/p' "${_repo_root}/pkg/opam/build.sh" | head -n1)"
    OPAM_VERSION="${_ver}"
    export OPAM_VERSION
  fi
}

repoexe_setup_opam() {
  _dest_dir="$1"
  _init_root=0
  if [ "${2:-}" = "--init-root" ]; then
    _init_root=1
  fi

  _repo_root="${REPO_ROOT:-$(pwd)}"
  repoexe_resolve_opam_meta
  _ver="${OPAM_VERSION}"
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

  _use_cache=0
  _cache_dir="${REPOEXE_OPAM_CACHE_DIR:-${_repo_root}/.opam-cache}"
  if [ -z "${REPOEXE_OPAM_NO_CACHE:-}" ]; then
    if mkdir -p "${_cache_dir}" 2>/dev/null && [ -w "${_cache_dir}" ]; then
      _use_cache=1
    fi
  fi

  if [ "${_use_cache}" -eq 1 ]; then
    _cached_bin="${_cache_dir}/opam-${_ver}-x86_64-linux"
  else
    _cached_bin="${TMPDIR:-/tmp}/opam-${_ver}-x86_64-linux"
  fi

  mkdir -p "${_dest_dir}" || return 1
  if [ ! -f "${_cached_bin}" ]; then
    echo "repoexe_setup_opam: downloading opam ${_ver}"
    _tmp_bin="$(mktemp "$(dirname "${_cached_bin}")/opam.XXXXXX")" || return 1
    if ! curl -fsSL -o "${_tmp_bin}" \
      "https://github.com/ocaml/opam/releases/download/${_ver}/opam-${_ver}-x86_64-linux"; then
      rm -f "${_tmp_bin}"
      return 1
    fi
    if ! echo "${_sha}  ${_tmp_bin}" | sha256sum -c -; then
      rm -f "${_tmp_bin}"
      return 1
    fi
    mv -f "${_tmp_bin}" "${_cached_bin}" || {
      rm -f "${_tmp_bin}"
      return 1
    }
  else
    echo "repoexe_setup_opam: reusing cached opam ${_ver}"
    echo "${_sha}  ${_cached_bin}" | sha256sum -c - || return 1
  fi
  cp -f "${_cached_bin}" "${_dest_dir}/opam" || return 1
  chmod 755 "${_dest_dir}/opam" || return 1

  OPAM_DIR="${_dest_dir}"
  export OPAM_DIR
  case ":${PATH}:" in
    *":${_dest_dir}:"*) ;;
    *) export PATH="${_dest_dir}:${PATH}" ;;
  esac

  if [ "${_init_root}" -eq 1 ]; then
    if [ "${_use_cache}" -eq 1 ]; then
      OPAMROOT="${OPAMROOT:-${_cache_dir}/opam-root}"
    else
      OPAMROOT="${OPAMROOT:-${TMPDIR:-/tmp}/opam-root}"
    fi
    export OPAMROOT
    if [ ! -f "${OPAMROOT}/config" ]; then
      echo "repoexe_setup_opam: initializing OPAMROOT at ${OPAMROOT}"
      "${_dest_dir}/opam" init --disable-sandboxing --bare --no-setup --yes || return 1
    fi
  fi
}
