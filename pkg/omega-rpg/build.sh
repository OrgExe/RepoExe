TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/omega-rpg"
TERMUX_PKG_DESCRIPTION="Complex rogue-like game of dungeon exploration"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.90-pa9"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/o/omega-rpg/omega-rpg_0.90-pa9.orig.tar.gz"
TERMUX_PKG_SHA256="1c91efa6939a9ca550cd0fad910fcc94c735893f33f6f80974632a65cca6fc42"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i "s|#define OMEGALIB \"./lib/\"|#define OMEGALIB \"${TERMUX_PREFIX}/share/games/omega-rpg/\"|" defs.h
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
	# Build host helper tools first
	(cd tools && make CC=gcc)
	(cd tools/libsrc && make maps.dat)
	gcc -O2 -o genclr genclr.c
	gcc -E -DBSD -DOMEGA_CLRGEN *.[ch] | ./genclr clrgen.c clrgen.h
	./tools/makedate > date.c
	# Cross-compile omega
	cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
int setreuid(uid_t r, uid_t e) { (void)r; (void)e; return 0; }
int setregid(gid_t r, gid_t e) { (void)r; (void)e; return 0; }
EOF
	"${CC}" -O2 -c android_privdrop_stub.c -o android_privdrop_stub.o
	make -j4 omega \
	  CC="${CC}" \
	  CFLAGS="${CFLAGS} -O2 -DBSD -fcommon -Wno-implicit-function-declaration -Wno-implicit-int -Wno-return-type -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw" \
	  CPPFLAGS="" \
	  OPDEF="" \
	  CUROBJ="" \
	  LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib" \
	  LIBS="android_privdrop_stub.o -lncursesw"
}

termux_step_make_install() {
	set -e
	install -Dm755 omega "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/omega-rpg"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/omega-rpg"
	cp -r lib/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/omega-rpg/"
	if [ -f maps.dat ]; then
	  install -Dm644 maps.dat "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/omega-rpg/maps.dat"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/omega-rpg" 2>/dev/null || true
	fi
}
