TERMUX_PKG_HOMEPAGE="https://www.cis.upenn.edu/~bcpierce/unison/"
TERMUX_PKG_DESCRIPTION="A file-synchronization tool for Unix and Windows"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.54.0"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://github.com/bcpierce00/unison/archive/refs/tags/v2.54.0.tar.gz"
TERMUX_PKG_SHA256="0f14154611a2dfebb8c229be85ceda29a750eace4fb75d06e0d43fe5b58a6e87"
TERMUX_PKG_SUGGESTS="openssh"
TERMUX_PKG_BLACKLISTED_ARCHES="arm, i686"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/unison-hostbuild-${TERMUX_ARCH}"
	rm -rf "${TERMUX_PKG_HOSTBUILD_DIR}"
	mkdir -p "${TERMUX_PKG_HOSTBUILD_DIR}/compat-lib"

	. "${REPO_ROOT:-.}/scripts/setup/ocaml.sh"
	repoexe_setup_ocaml "${TERMUX_PKG_HOSTBUILD_DIR}" "${TARGET_ARCH:-aarch64}"

	printf 'INPUT(-lc)\n' > "${TERMUX_PKG_HOSTBUILD_DIR}/compat-lib/libutil.so"
	printf 'INPUT(-lc)\n' > "${TERMUX_PKG_HOSTBUILD_DIR}/compat-lib/libutil.a"
	for tool in ocamlc ocamlopt; do
	  cat > "${TERMUX_PKG_HOSTBUILD_DIR}/cross-bin/${tool}" <<EOF
#!/bin/sh
OCAMLLIB="${TERMUX_PKG_HOSTBUILD_DIR}/cross-lib" exec "${TERMUX_PKG_HOSTBUILD_DIR}/cross-bin/${tool}.opt" -ccopt "-L${TERMUX_PKG_HOSTBUILD_DIR}/compat-lib" "\$@"
EOF
	  chmod 755 "${TERMUX_PKG_HOSTBUILD_DIR}/cross-bin/${tool}"
	done
}

termux_step_make() {
	set -e
	NPROC="$(nproc)"
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/unison-hostbuild-${TERMUX_ARCH}"
	export PATH="${TERMUX_PKG_HOSTBUILD_DIR}/cross-bin:${TERMUX_PKG_HOSTBUILD_DIR}/host-ocaml/bin:${PATH}"
	export OCAMLC="${TERMUX_PKG_HOSTBUILD_DIR}/cross-bin/ocamlc"
	export OCAMLOPT="${TERMUX_PKG_HOSTBUILD_DIR}/cross-bin/ocamlopt"
	make -C src NATIVE=true tui fsmonitor -j"${NPROC}"
}

termux_step_make_install() {
	set -e
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/unison-hostbuild-${TERMUX_ARCH}"
	install -Dm755 src/unison "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/unison"
	install -Dm755 src/unison-fsmonitor "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/unison-fsmonitor"
	rm -rf "${TERMUX_PKG_HOSTBUILD_DIR}"
}
