import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

export interface TermuxRunnerOptions {
  pkgDir: string;
  srcDir: string;
  buildDir: string;
  hostBuildDir: string;
  stageDir: string;
  prefixDir: string;
  env: Record<string, string>;
  quiet?: boolean;
}

const TERMUX_RUN_SCRIPT = `
set -eo pipefail

export CFLAGS="\${CFLAGS:-}"
export CXXFLAGS="\${CXXFLAGS:-}"
export LDFLAGS="\${LDFLAGS:-}"
export CPPFLAGS="\${CPPFLAGS:-}"
# Prevent GNU Make's implicit $(TARGET_ARCH) rule from passing the arch name as a filename to clang
unset TARGET_ARCH

PKG_DIR="$1"
BUILD_SH="$PKG_DIR/build.sh"

mkdir -p "$TERMUX_PKG_BUILDDIR" "$TERMUX_PKG_MASSAGEDIR/$TERMUX_PREFIX"

# Default Termux-compatible step implementations (overridden by build.sh if defined)
termux_step_host_build() { :; }
termux_step_post_get_source() { :; }
termux_step_pre_configure() { :; }
termux_step_configure() {
  if [ "\${TERMUX_PKG_FORCE_CMAKE:-false}" = "true" ] || { [ -f "$TERMUX_PKG_SRCDIR/CMakeLists.txt" ] && [ ! -x "$TERMUX_PKG_SRCDIR/configure" ]; }; then
    cmake -S "$TERMUX_PKG_SRCDIR" -B "$TERMUX_PKG_BUILDDIR" -G Ninja \\
      -DCMAKE_INSTALL_PREFIX="$TERMUX_PREFIX" \\
      -DCMAKE_BUILD_TYPE=Release \\
      -DCMAKE_SYSTEM_NAME=Android \\
      -DCMAKE_SYSTEM_VERSION="$TERMUX_PKG_API_LEVEL" \\
      -DCMAKE_ANDROID_NDK="$NDK" \\
      -DCMAKE_ANDROID_ARCH_ABI="\${CMAKE_ANDROID_ABI:-arm64-v8a}" \\
      \${TERMUX_PKG_EXTRA_CONFIGURE_ARGS:-}
  elif [ -f "$TERMUX_PKG_SRCDIR/meson.build" ] && [ ! -x "$TERMUX_PKG_SRCDIR/configure" ]; then
    local cross_file="\${TMPDIR:-/tmp}/meson-cross.ini"
    if [ -f "$cross_file" ]; then
      meson setup "$TERMUX_PKG_BUILDDIR" "$TERMUX_PKG_SRCDIR" \\
        --cross-file "$cross_file" \\
        --prefix="$TERMUX_PREFIX" \\
        --libdir="$TERMUX_PREFIX/lib" \\
        \${TERMUX_PKG_EXTRA_CONFIGURE_ARGS:-}
    else
      meson setup "$TERMUX_PKG_BUILDDIR" "$TERMUX_PKG_SRCDIR" \\
        --prefix="$TERMUX_PREFIX" \\
        --libdir="$TERMUX_PREFIX/lib" \\
        \${TERMUX_PKG_EXTRA_CONFIGURE_ARGS:-}
    fi
  elif [ -x "$TERMUX_PKG_SRCDIR/configure" ]; then
    (cd "$TERMUX_PKG_BUILDDIR" && "$TERMUX_PKG_SRCDIR/configure" \\
      --host="$TERMUX_HOST_PLATFORM" \\
      --prefix="$TERMUX_PREFIX" \\
      --bindir="$TERMUX_PREFIX/bin" \\
      --libdir="$TERMUX_PREFIX/lib" \\
      --includedir="$TERMUX_PREFIX/include" \\
      --disable-rpath \\
      \${TERMUX_PKG_EXTRA_CONFIGURE_ARGS:-})
  fi
}
termux_step_post_configure() { :; }
termux_step_make() {
  if [ -f "$TERMUX_PKG_BUILDDIR/build.ninja" ]; then
    ninja -C "$TERMUX_PKG_BUILDDIR" -j"$(nproc)" \${TERMUX_PKG_EXTRA_MAKE_ARGS:-}
  elif [ -f "$TERMUX_PKG_BUILDDIR/Makefile" ] || [ -f "$TERMUX_PKG_BUILDDIR/makefile" ] || [ -f "$TERMUX_PKG_BUILDDIR/GNUmakefile" ]; then
    make -C "$TERMUX_PKG_BUILDDIR" -j"$(nproc)" \${TERMUX_PKG_EXTRA_MAKE_ARGS:-}
  fi
}
termux_step_post_make() { :; }
termux_step_make_install() {
  if [ -f "$TERMUX_PKG_BUILDDIR/build.ninja" ]; then
    DESTDIR="$TERMUX_PKG_MASSAGEDIR" ninja -C "$TERMUX_PKG_BUILDDIR" install
  elif [ -f "$TERMUX_PKG_BUILDDIR/Makefile" ] || [ -f "$TERMUX_PKG_BUILDDIR/makefile" ] || [ -f "$TERMUX_PKG_BUILDDIR/GNUmakefile" ]; then
    make -C "$TERMUX_PKG_BUILDDIR" install DESTDIR="$TERMUX_PKG_MASSAGEDIR"
  fi
}
termux_step_post_make_install() { :; }
termux_step_post_massage() { :; }

# Source optional upstream termux-packages helpers when available
if [ -n "\${TERMUX_PACKAGES_DIR:-}" ] && [ -d "$TERMUX_PACKAGES_DIR/scripts/build" ]; then
  for helper in "$TERMUX_PACKAGES_DIR"/scripts/build/setup/termux_setup_*.sh; do
    if [ -f "$helper" ]; then
      # shellcheck source=/dev/null
      source "$helper" || true
    fi
  done
fi

# Source pure Termux build.sh (overrides defaults above)
# shellcheck source=/dev/null
source "$BUILD_SH"

# Honour TERMUX_PKG_BUILD_IN_SRC
if [ "\${TERMUX_PKG_BUILD_IN_SRC:-false}" = "true" ]; then
  TERMUX_PKG_BUILDDIR="$TERMUX_PKG_SRCDIR"
  export TERMUX_PKG_BUILDDIR
fi

# Optional hostbuild phase
if [ "\${TERMUX_PKG_HOSTBUILD:-false}" = "true" ]; then
  mkdir -p "$TERMUX_PKG_HOSTBUILD_DIR"
  (
    cd "$TERMUX_PKG_HOSTBUILD_DIR"
    unset CC CXX CFLAGS CXXFLAGS LDFLAGS CPPFLAGS AR RANLIB STRIP AS ASPP PKG_CONFIG_PATH PKG_CONFIG_LIBDIR PKG_CONFIG_SYSROOT_DIR DESTDIR
    export PATH="/usr/bin:/bin:/usr/local/bin:\${PATH:-}"
    termux_step_host_build
  )
fi

cd "$TERMUX_PKG_SRCDIR"
termux_step_post_get_source

cd "$TERMUX_PKG_BUILDDIR"
termux_step_pre_configure
cd "$TERMUX_PKG_BUILDDIR"
termux_step_configure
cd "$TERMUX_PKG_BUILDDIR"
termux_step_post_configure
cd "$TERMUX_PKG_BUILDDIR"
termux_step_make
cd "$TERMUX_PKG_BUILDDIR"
termux_step_post_make
cd "$TERMUX_PKG_BUILDDIR"
termux_step_make_install
cd "$TERMUX_PKG_BUILDDIR"
termux_step_post_make_install

# Apply TERMUX_PKG_RM_AFTER_INSTALL if declared
if [ -n "\${TERMUX_PKG_RM_AFTER_INSTALL:-}" ]; then
  while IFS= read -r rel; do
    rel="\${rel#./}"
    [ -z "$rel" ] && continue
    rm -rf "$TERMUX_PKG_MASSAGEDIR/$TERMUX_PREFIX/$rel"
  done <<< "$TERMUX_PKG_RM_AFTER_INSTALL"
fi

# Install TERMUX_PKG_LICENSE_FILE into share/doc/<pkg>/copyright when declared
if [ -n "\${TERMUX_PKG_LICENSE_FILE:-}" ]; then
  _doc_dir="$TERMUX_PKG_MASSAGEDIR/$TERMUX_PREFIX/share/doc/$(basename "$PKG_DIR")"
  mkdir -p "$_doc_dir"
  IFS=',' read -ra _lic_files <<< "$TERMUX_PKG_LICENSE_FILE"
  for lf in "\${_lic_files[@]}"; do
    lf="$(echo "$lf" | xargs)"
    if [ -f "$TERMUX_PKG_SRCDIR/$lf" ]; then
      cp -f "$TERMUX_PKG_SRCDIR/$lf" "$_doc_dir/"
    fi
  done
fi

termux_step_post_massage
`;

export function runTermuxBuildSh(opts: TermuxRunnerOptions): void {
  const absPkgDir = resolve(opts.pkgDir);
  const buildShPath = join(absPkgDir, 'build.sh');
  if (!existsSync(buildShPath)) {
    throw new Error(`Missing build.sh in ${absPkgDir}`);
  }

  mkdirSync(opts.buildDir, { recursive: true });
  mkdirSync(opts.stageDir, { recursive: true });

  const arch = opts.env.TARGET_ARCH || opts.env.TERMUX_ARCH || 'aarch64';
  const cmakeAbiMap: Record<string, string> = {
    aarch64: 'arm64-v8a',
    arm: 'armeabi-v7a',
    x86_64: 'x86_64',
    i686: 'x86',
  };

  const runEnv: Record<string, string> = {
    ...opts.env,
    TERMUX_ARCH: arch,
    TERMUX_PREFIX: opts.prefixDir,
    TERMUX_PKG_SRCDIR: opts.srcDir,
    TERMUX_PKG_BUILDDIR: opts.buildDir,
    TERMUX_PKG_HOSTBUILD_DIR: opts.hostBuildDir,
    TERMUX_PKG_MASSAGEDIR: opts.stageDir,
    TERMUX_PKG_TMPDIR: opts.env.TMPDIR || join(opts.stageDir, 'tmp'),
    CMAKE_ANDROID_ABI: cmakeAbiMap[arch] || 'arm64-v8a',
    CC: opts.env.CC || opts.env.CC_BIN || 'clang',
    CXX: opts.env.CXX || opts.env.CXX_BIN || 'clang++',
    AR: opts.env.AR || opts.env.AR_BIN || 'llvm-ar',
    RANLIB: opts.env.RANLIB || opts.env.RANLIB_BIN || 'llvm-ranlib',
    STRIP: opts.env.STRIP || opts.env.STRIP_BIN || 'llvm-strip',
  };

  if (!opts.quiet) {
    console.log(`[${absPkgDir}] Running Termux build.sh pipeline...`);
  }

  const res = spawnSync('bash', ['-c', TERMUX_RUN_SCRIPT, '_', absPkgDir], {
    stdio: 'inherit',
    env: runEnv,
    cwd: opts.srcDir,
  });

  if (res.status !== 0) {
    throw new Error(`Termux build.sh failed for ${absPkgDir} (exit ${res.status})`);
  }
}
