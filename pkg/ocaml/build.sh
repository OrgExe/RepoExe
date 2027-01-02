TERMUX_PKG_HOMEPAGE="https://ocaml.org/"
TERMUX_PKG_DESCRIPTION="Industrial strength programming language with an emphasis on expressive types and safety"
TERMUX_PKG_LICENSE="LGPL-2.1-only"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="5.5.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://github.com/ocaml/ocaml/releases/download/5.5.2/ocaml-5.5.2.tar.gz"
TERMUX_PKG_SHA256="bb3ffef5e4fce4f04915b9f254f570663311e1f227fd669aa87a5ef7de9a1523"
TERMUX_PKG_SUGGESTS="clang"
TERMUX_PKG_BLACKLISTED_ARCHES="arm, i686"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	set -e
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/ocaml-hostbuild-${TERMUX_ARCH}"
	rm -rf "${TERMUX_PKG_HOSTBUILD_DIR}"
	mkdir -p "${TERMUX_PKG_HOSTBUILD_DIR}"

	. "${REPO_ROOT:-.}/scripts/setup/ocaml.sh"
	OCAML_VERSION="5.5.2" \
	OCAML_SHA256="bb3ffef5e4fce4f04915b9f254f570663311e1f227fd669aa87a5ef7de9a1523" \
	repoexe_setup_ocaml "${TERMUX_PKG_HOSTBUILD_DIR}"

	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) HOST_TRIPLE="aarch64-linux-android" ;;
	  x86_64) HOST_TRIPLE="x86_64-linux-android" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac

	export PATH="${TERMUX_PKG_HOSTBUILD_DIR}/host-ocaml/bin:${PATH}"
	export CC="${CC_BIN}"
	export AS="${CC_BIN} -c"
	export ASPP="${CC_BIN} -c"
	export AR="${AR_BIN}"
	export RANLIB="${RANLIB_BIN}"
	export STRIP="${STRIP_BIN}"
	export LDFLAGS="${LDFLAGS:-} -lm"

	BUILD_TRIPLE="$(gcc -dumpmachine)"
	./configure \
	  --prefix="${TERMUX_PREFIX}" \
	  --mandir="${TERMUX_PREFIX}/share/man" \
	  --disable-ocamldoc \
	  --without-zstd \
	  --build="${BUILD_TRIPLE}" \
	  --target="${HOST_TRIPLE}" \
	  TARGET_LIBDIR="${TERMUX_PREFIX}/lib/ocaml" \
	  PARTIALLD="ld -r" \
	  ac_cv_func_getentropy=no \
	  ac_cv_func_getlogin_r=no
}

termux_step_make() {
	set -e
	NPROC="$(nproc)"
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/ocaml-hostbuild-${TERMUX_ARCH}"
	export PATH="${TERMUX_PKG_HOSTBUILD_DIR}/host-ocaml/bin:${PATH}"
	export CC="${CC_BIN}"
	export AS="${CC_BIN} -c"
	export ASPP="${CC_BIN} -c"
	export AR="${AR_BIN}"
	export RANLIB="${RANLIB_BIN}"
	export STRIP="${STRIP_BIN}"
	export LDFLAGS="${LDFLAGS:-} -lm"

	make crossopt -j"${NPROC}"

	# Save the host cross-compiler so we can compile target .opt binaries with it
	cp ocamlopt.opt ocamlopt.cross

	# Set HOST to TARGET so target compilers, runtime, and Makefile.config report native host
	target_triplet="$(sed -n 's/^TARGET=//p' Makefile.config)"
	host_triplet="$(sed -n 's/^HOST=//p' Makefile.config)"
	sed -i "s/^HOST=.*/HOST=${target_triplet}/" Makefile.config
	if [ -n "${host_triplet}" ] && [ "${host_triplet}" != "${target_triplet}" ]; then
	  grep -rlF "${host_triplet}" utils/ | xargs -r sed -i "s|${host_triplet}|${target_triplet}|g"
	fi
	rm -f utils/config*.cm* utils/config*.o compilerlibs/ocamlcommon.cm* compilerlibs/ocamlcommon.a \
	  runtime/build_config.h runtime/*.o runtime/*.a runtime/*.so \
	  runtime/ocamlrun runtime/ocamlrund runtime/ocamlruni \
	  stdlib/libcamlrun.a stdlib/libasmrun.a
	make -j"${NPROC}" runtime-all runtime-allopt stdlib/libcamlrun.a stdlib/libasmrun.a

	# Rebuild native .opt binaries for the target architecture
	rm -f driver/main.cmx driver/optmain.cmx lex/*.cmx \
	  tools/ocamldep.cmx tools/ocamlobjinfo.cmx \
	  ocamlc.opt ocamlopt.opt lex/ocamllex.opt \
	  tools/ocamldep.opt tools/ocamlobjinfo.opt
	make -j"${NPROC}" \
	  ocamlc.opt ocamlopt.opt lex/ocamllex.opt tools-allopt.opt \
	  OCAMLRUN=ocamlrun NEW_OCAMLRUN=ocamlrun \
	  BOOT_OCAMLLEX=ocamllex OCAMLYACC=ocamlyacc \
	  BINDIR="${TERMUX_PREFIX}/bin" \
	  CAMLC=ocamlc \
	  CAMLOPT="$PWD/ocamlopt.cross -nostdlib -I $PWD/stdlib -I $PWD/otherlibs/dynlink"

	# Rebuild bytecode binaries with the target ocamlrun launcher path
	rm -f ocamlc ocamlopt ocaml lex/ocamllex \
	  tools/ocamldep tools/ocamlobjinfo tools/ocamlcp \
	  tools/ocamlcmt tools/ocamlmklib tools/ocamlmktop \
	  tools/ocamloptp tools/ocamlprof
	make -j"${NPROC}" \
	  ocamlc ocamlopt ocaml lex/ocamllex tools-all \
	  OCAMLRUN=ocamlrun NEW_OCAMLRUN=ocamlrun \
	  BOOT_OCAMLLEX=ocamllex OCAMLYACC=ocamlyacc \
	  BINDIR="${TERMUX_PREFIX}/bin" \
	  CAMLC=ocamlc
}

termux_step_make_install() {
	set -e
	HOSTBUILD_DIR="${TMPDIR:-/tmp}/ocaml-hostbuild-${TERMUX_ARCH}"
	export PATH="${TERMUX_PKG_HOSTBUILD_DIR}/host-ocaml/bin:${PATH}"

	# Avoid `make installcross` which overwrites lex/ocamllex.opt with a symlink to host ocamllex
	for f in tools/profiling.o toplevel/topstart.o; do
	  [ -e "$f" ] || touch "$f"
	done
	make install DESTDIR="${TERMUX_PKG_MASSAGEDIR}" build_ocamldoc=false WITH_DEBUGGER= OCAMLRUN=ocamlrun
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib/ocaml"
	printf '%s\n%s\n' "${TERMUX_PREFIX}/lib/ocaml/stublibs" "${TERMUX_PREFIX}/lib/ocaml" \
	  > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib/ocaml/ld.conf"
	rm -rf "${TERMUX_PKG_HOSTBUILD_DIR}"
}
