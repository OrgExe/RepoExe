TERMUX_PKG_HOMEPAGE="http://www.catb.org/~esr/open-adventure/"
TERMUX_PKG_DESCRIPTION="Colossal Cave Adventure (open-adventure)"
TERMUX_PKG_LICENSE="BSD-2-Clause"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.22"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="git+https://gitlab.com/esr/open-adventure.git"
TERMUX_PKG_GIT_BRANCH="1.22"
TERMUX_PKG_DEPENDS="libedit"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	curl -fsSL https://files.pythonhosted.org/packages/54/ed/79a089b6be93607fa5cdaedf301d7dfb23af5f25c398d5ead2525b063e17/pyyaml-6.0.2.tar.gz | tar xz --strip-components=2 -C . --wildcards '*/lib/yaml'
	PYTHONPATH="$PWD" python3 ./make_dungeon.py
	rm -rf yaml
}

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	ARCH_SEL="${TARGET_ARCH:-aarch64}"
	unset TARGET_ARCH
	case "${ARCH_SEL}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	esac
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	make -j4 advent \
	  CC="${CC}" \
	  INC="-I${TERMUX_PREFIX}/include" \
	  LDFLAGS="${LDFLAGS}" \
	  LIBS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -ledit"
}

termux_step_make_install() {
	install -Dm755 advent "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/advent"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/advent" 2>/dev/null || true
	fi
}
