TERMUX_PKG_HOMEPAGE="https://typespeed.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Test your typing speed and get your fingers' CPS"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.6.5"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="http://deb.debian.org/debian/pool/main/t/typespeed/typespeed_0.6.5.orig.tar.gz"
TERMUX_PKG_SHA256="5c860385ceed8a60f13217cc0192c4c2b4705c3e80f9866f7d72ff306eb72961"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/^CC = gcc$/CC = @CC@/' src/Makefile.in testsuite/Makefile.in
	for f in config.sub config.guess; do
	  if [ -f "/usr/share/misc/$f" ]; then
	    cp -f "/usr/share/misc/$f" "$f"
	  else
	    cp -f /usr/share/automake-*/"$f" "$f" 2>/dev/null || true
	  fi
	done
}

termux_step_configure() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	ARCH_SEL="${TARGET_ARCH:-aarch64}"
	unset TARGET_ARCH
	case "${ARCH_SEL}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CFLAGS="${CFLAGS} -fcommon -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw"
	export LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	export LIBS="-lncursesw"
	./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --disable-nls \
	  ac_cv_func_malloc_0_nonnull=yes \
	  ac_cv_func_realloc_0_nonnull=yes
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
int setresuid(uid_t r, uid_t e, uid_t s) { (void)r; (void)e; (void)s; return 0; }
int setresgid(gid_t r, gid_t e, gid_t s) { (void)r; (void)e; (void)s; return 0; }
EOF
	"${NDK_BIN}/${CLANG_PREFIX}-clang" -O2 -c android_privdrop_stub.c -o android_privdrop_stub.o
	make -j4 LIBS="-lncursesw $(pwd)/android_privdrop_stub.o"
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/typespeed" 2>/dev/null || true
	fi
}
