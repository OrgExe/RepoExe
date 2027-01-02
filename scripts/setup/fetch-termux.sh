#!/usr/bin/env bash
set -euo pipefail

# Fetches upstream termux/termux-packages (shallow) so RepoExe reuses
# Termux's real build scripts, setup helpers, and NDK patches directly.
# Set TERMUX_PACKAGES_REF=<sha-or-branch> to bisect or freeze a commit.

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TARGET_DIR="${TERMUX_PACKAGES_DIR:-${REPO_ROOT}/.cache/termux-packages}"
REMOTE_URL="${TERMUX_PACKAGES_URL:-https://github.com/termux/termux-packages.git}"
REF="${TERMUX_PACKAGES_REF:-master}"

if [ -d "${TARGET_DIR}/.git" ]; then
  if [ "${TERMUX_PACKAGES_OFFLINE:-0}" = "1" ]; then
    echo "Using cached termux-packages at ${TARGET_DIR} (offline mode)"
    exit 0
  fi
  echo "Updating termux-packages (${REF}) in ${TARGET_DIR}..."
  git -C "${TARGET_DIR}" fetch -q --depth 1 origin "${REF}"
  git -C "${TARGET_DIR}" checkout -q --detach FETCH_HEAD
  exit 0
fi

mkdir -p "$(dirname "${TARGET_DIR}")"
echo "Cloning termux-packages (${REF}) into ${TARGET_DIR}..."
if [ "${REF}" = "master" ] || [ "${REF}" = "main" ]; then
  git clone -q --depth 1 --branch "${REF}" --single-branch "${REMOTE_URL}" "${TARGET_DIR}"
else
  git init -q "${TARGET_DIR}"
  git -C "${TARGET_DIR}" remote add origin "${REMOTE_URL}"
  git -C "${TARGET_DIR}" fetch -q --depth 1 origin "${REF}"
  git -C "${TARGET_DIR}" checkout -q --detach FETCH_HEAD
fi
