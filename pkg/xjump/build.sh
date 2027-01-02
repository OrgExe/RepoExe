TERMUX_PKG_HOMEPAGE="https://github.com/hugomg/xjump/"
TERMUX_PKG_DESCRIPTION="Jumping game for X"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.9.3"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/x/xjump/xjump_2.9.3.orig.tar.gz"
TERMUX_PKG_SHA256="8949d1f917f0b6f27383b05ea74e1c382b6b94bc416b59b87683d6ba64a77ca4"
TERMUX_PKG_DEPENDS="libx11, libxaw, libxpm, libxt"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CC_BIN="${NDK_BIN}/aarch64-linux-android24-clang" ;;
	  arm) CC_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
	  x86_64) CC_BIN="${NDK_BIN}/x86_64-linux-android24-clang" ;;
	  i686) CC_BIN="${NDK_BIN}/i686-linux-android24-clang" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	cat <<EOF > config.h
#define PACKAGE_NAME "xjump"
#define MAJOR_VERSION "2"
#define MINOR_VERSION "9"
#define VERSION "2.9.3"
EOF
	X_CFLAGS="$(pkg-config --cflags x11 xaw7 xpm xt 2>/dev/null || echo "-I${TERMUX_PREFIX}/include")"
	X_LIBS="$(pkg-config --libs x11 xaw7 xpm xt 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lXaw -lXmu -lXt -lXpm -lX11")"
	cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
#include <unistd.h>
int setgroups(size_t size, const gid_t *list) { (void)size; (void)list; return 0; }
int setresuid(uid_t r, uid_t e, uid_t s) { (void)r; (void)e; (void)s; return 0; }
int setresgid(gid_t r, gid_t e, gid_t s) { (void)r; (void)e; (void)s; return 0; }
EOF
	"${CC_BIN}" -O2 -std=c99 -fcommon -Wno-implicit-function-declaration \
	  -DXJUMP_THEMES_DIR=\"${TERMUX_PREFIX}/share/xjump/themes\" \
	  -DXJUMP_SPRITES_FILEPATH=\"${TERMUX_PREFIX}/share/xjump/themes/default.xpm\" \
	  -DXJUMP_HIGHSCORE_FILEPATH=\"${TERMUX_PREFIX}/var/games/xjump/highscores\" \
	  -DXJUMP_HIGHSCORE_ENTRIES=20 \
	  -DXJUMP_GLOBAL_SETTINGS_DIR=\"${TERMUX_PREFIX}/etc\" \
	  -DXJUMP_CONFIG_FILENAME='"xjump.conf"' \
	  -I. -Isrc ${X_CFLAGS} ${CFLAGS:-} \
	  android_privdrop_stub.c src/game.c src/main.c src/misc.c src/record.c src/resource.c src/safestr.c \
	  -o xjump \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${X_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 xjump "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/xjump"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/xjump/themes" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/xjump"
	cp -R themes/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/xjump/themes/"
	install -Dm644 xjump.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/xjump.6"
	install -Dm644 xjump.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/xjump.desktop"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/xjump" 2>/dev/null || true
	fi
}
