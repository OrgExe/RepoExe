TERMUX_PKG_HOMEPAGE="https://opam.ocaml.org/"
TERMUX_PKG_DESCRIPTION="A source-based package manager for OCaml"
TERMUX_PKG_LICENSE="LGPL-2.1-only"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.6.1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://github.com/ocaml/opam/releases/download/2.6.1/opam-full-2.6.1.tar.gz"
TERMUX_PKG_SHA256="ebbaffa4192e69d612d2c1a5fc5a15b32730322d7e34bc4456ad4076bb987007"
TERMUX_PKG_DEPENDS="libc++, ocaml, unzip"
TERMUX_PKG_RECOMMENDS="bzip2, curl, git, m4, make, patch, rsync, tar, xz-utils"
TERMUX_PKG_BLACKLISTED_ARCHES="arm, i686"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/opam-hostbuild-${TERMUX_ARCH}"
	rm -rf "${TERMUX_PKG_HOSTBUILD_DIR}"
	mkdir -p "${TERMUX_PKG_HOSTBUILD_DIR}"

	. "${REPO_ROOT:-.}/scripts/setup/ocaml.sh"
	repoexe_setup_ocaml "${TERMUX_PKG_HOSTBUILD_DIR}" "${TARGET_ARCH:-aarch64}"

	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) HOST_TRIPLE="aarch64-linux-android" ;;
	  x86_64) HOST_TRIPLE="x86_64-linux-android" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac

	export PATH="${TERMUX_PKG_HOSTBUILD_DIR}/host-ocaml/bin:${PATH}"

	./configure \
	  --prefix="${TERMUX_PREFIX}" \
	  --host="${HOST_TRIPLE}" \
	  --mandir="${TERMUX_PREFIX}/share/man" \
	  --with-vendored-deps \
	  --disable-static \
	  MAKE=make
}

termux_step_make() {
	set -e
	NPROC="$(nproc)"
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/opam-hostbuild-${TERMUX_ARCH}"
	export PATH="${TERMUX_PKG_HOSTBUILD_DIR}/host-ocaml/bin:${PATH}"
	export CC="${CC_BIN}"
	export CXX="${CXX_BIN}"
	export AR="${AR_BIN}"
	export RANLIB="${RANLIB_BIN}"

	make -C src_ext dune-local.stamp
	make src_ext/dune-local/_boot/dune.exe -j"${NPROC}"

	export OCAMLFIND_CONF="${TERMUX_PKG_HOSTBUILD_DIR}/findlib.conf"
	src_ext/dune-local/_boot/dune.exe build \
	  --profile=release \
	  --root . \
	  -x android \
	  -j "${NPROC}" \
	  -- _build/default.android/src/client/opamMain.exe _build/default.android/src/tools/opam_installer.exe
}

termux_step_make_install() {
	set -e
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/opam-hostbuild-${TERMUX_ARCH}"
	install -Dm755 "_build/default.android/src/client/opamMain.exe" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/opam"
	install -Dm755 "_build/default.android/src/tools/opam_installer.exe" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/opam-installer"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc/profile.d"
	cat > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc/profile.d/opam.sh" <<EOF
export DUNE_CONFIG__LANDLOCK="${DUNE_CONFIG__LANDLOCK:-disabled}"
export LUV_USE_SYSTEM_LIBUV="${LUV_USE_SYSTEM_LIBUV:-yes}"
export CAML_LD_LIBRARY_PATH="${CAML_LD_LIBRARY_PATH:+\$CAML_LD_LIBRARY_PATH:}${OPAM_SWITCH_PREFIX:-\$HOME/.opam/default}/lib/stublibs:${TERMUX_PREFIX}/lib/ocaml/stublibs"
EOF
	rm -rf "${TERMUX_PKG_HOSTBUILD_DIR}"
}
