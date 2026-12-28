#!/bin/sh
# Setup and activate a Python crossenv targeting Termux/Bionic Python.
# Usage (must be sourced from a POSIX sh recipe phase):
#   . repoexe-setup-python-crossenv <crossenv-dir> [target-python]
#
# Installs pinned setuptools/wheel into build-pip and cross-pip, activates the
# crossenv, and prioritizes cross/bin on PATH so recipes can invoke cross-pip
# and build-pip directly.

_rce_setup_python_crossenv() {
  _rce_crossenv_dir="${1:-}"
  if [ -z "${_rce_crossenv_dir}" ]; then
    echo "Usage: . repoexe-setup-python-crossenv <crossenv-dir> [target-python]" >&2
    return 1
  fi

  _rce_prefix="${PREFIX:-/data/data/com.termux/files/usr}"
  _rce_target_py="${2:-${_rce_prefix}/bin/python3}"
  _rce_host_py="${HOST_PYTHON:-python3}"
  _rce_crossenv_src="${CROSSENV_SRC:-/opt/crossenv}"

  if [ ! -e "${_rce_target_py}" ]; then
    echo "Error: target Python not found at ${_rce_target_py}" >&2
    return 1
  fi

  if [ ! -d "${_rce_crossenv_src}/crossenv" ]; then
    echo "Error: crossenv source not found at ${_rce_crossenv_src}/crossenv" >&2
    return 1
  fi

  _rce_host_ver="$("${_rce_host_py}" -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')" || {
    echo "Error: failed to query host Python version (${_rce_host_py})" >&2
    return 1
  }

  if [ ! -d "${_rce_prefix}/lib/python${_rce_host_ver}" ]; then
    echo "Error: Python version mismatch: host is ${_rce_host_ver}, but ${_rce_prefix}/lib/python${_rce_host_ver} does not exist" >&2
    return 1
  fi

  if [ ! -d "${_rce_crossenv_dir}" ]; then
    _rce_cc="${CC_BIN:-${CC:-}}"
    if [ -n "${_rce_cc}" ]; then
      set -- --cc "${_rce_cc}" "${_rce_target_py}" "${_rce_crossenv_dir}"
    else
      set -- "${_rce_target_py}" "${_rce_crossenv_dir}"
    fi
    PYTHONPATH="${_rce_crossenv_src}${PYTHONPATH:+:${PYTHONPATH}}" \
      "${_rce_host_py}" -m crossenv "$@" || {
      echo "Error: crossenv creation failed for ${_rce_target_py}" >&2
      return 1
    }
  fi

  # shellcheck disable=SC1091
  . "${_rce_crossenv_dir}/bin/activate" || {
    echo "Error: failed to activate crossenv at ${_rce_crossenv_dir}" >&2
    return 1
  }

  _rce_wheels_dir="${PYTHON_WHEELS_DIR:-/opt/python-wheels}"
  build-pip install --no-input --no-index --find-links="${_rce_wheels_dir}" 'setuptools>=70' 'wheel>=0.46' || {
    echo "Error: failed to install setuptools/wheel in build-pip" >&2
    return 1
  }
  cross-pip install --no-input --no-index --find-links="${_rce_wheels_dir}" 'setuptools>=70' 'wheel>=0.46' || {
    echo "Error: failed to install setuptools/wheel in cross-pip" >&2
    return 1
  }

  _rce_cross_bin="${_rce_crossenv_dir}/cross/bin"
  PATH="${_rce_crossenv_dir}/build/bin:${PATH}"
  _rce_filtered_path="$(printf '%s' "${PATH}" | tr ':' '\n' | grep -vxF "${_rce_cross_bin}" | paste -sd ':' -)"
  export PATH="${_rce_cross_bin}:${_rce_filtered_path}"

  # Ensure build sysconfig resolves prefixes to Termux PREFIX.
  _rce_sysconfig_mod="$("${_rce_crossenv_dir}/build/bin/python" -c 'import sysconfig; print(sysconfig.__file__)')"
  _rce_build_site="${_rce_crossenv_dir}/build/lib/python${_rce_host_ver}/site-packages"
  _rce_sysconfig_dst="${_rce_build_site}/${_rce_sysconfig_mod##*/}"
  if [ -n "${_rce_sysconfig_mod}" ] && [ -f "${_rce_sysconfig_mod}" ] && [ ! -f "${_rce_sysconfig_dst}" ]; then
    mkdir -p "${_rce_build_site}"
    cp "${_rce_sysconfig_mod}" "${_rce_sysconfig_dst}"
    sed -i "s|os.path.normpath(sys\..*prefix)|\"${_rce_prefix}\"|g" "${_rce_sysconfig_dst}"
  fi
}

_rce_setup_python_crossenv "$@"
_rce_rc=$?
unset -f _rce_setup_python_crossenv
unset _rce_crossenv_dir _rce_prefix _rce_target_py _rce_host_py _rce_crossenv_src \
  _rce_wheels_dir _rce_host_ver _rce_cc _rce_cross_bin _rce_filtered_path _rce_sysconfig_mod \
  _rce_build_site _rce_sysconfig_dst
if [ "${_rce_rc}" -ne 0 ]; then
  unset _rce_rc
  # shellcheck disable=SC2317
  return 1 2>/dev/null || exit 1
fi
unset _rce_rc
