TERMUX_PKG_HOMEPAGE="https://sdl-asylum.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Surreal platform shoot-em-up game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.3.2"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/a/asylum/asylum_0.3.2.orig.tar.gz"
TERMUX_PKG_SHA256="94c5bc7de89f185cbc0ac7a4add21e890ca9680a6d01c21841aae69c4b9e724f"
TERMUX_PKG_DEPENDS="sdl, sdl-mixer, mesa, libglvnd, glu"
TERMUX_PKG_BUILD_DEPENDS="mesa-dev, libglvnd-dev"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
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
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	rm -f asylum *.o
	cat <<'EOF' > android_privdrop_stub.c
#include <sys/types.h>
int setreuid(uid_t r, uid_t e) { (void)r; (void)e; return 0; }
int setregid(gid_t r, gid_t e) { (void)r; (void)e; return 0; }
EOF
	"${CC}" -O2 -c android_privdrop_stub.c -o android_privdrop_stub.o
	make -j"${NPROC:-2}" TARGET_ARCH="" HOST=generic CC="${CXX}" CFLAGS="-O2 -std=c++03 -funsigned-char -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL" INSTALLBIN="${TERMUX_PREFIX}/bin/asylum" INSTALLRESOURCEPATH="${TERMUX_PREFIX}/share/games/asylum" INSTALLHISCORES="${TERMUX_PREFIX}/var/games/asylum" LIBS="android_privdrop_stub.o -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lSDL_mixer -lSDL -lGL -lGLU -lm" build
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/asylum" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/asylum" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	install -m 755 asylum "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/asylum"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/asylum/"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/asylum.desktop"
[Desktop Entry]
Type=Application
Name=Asylum
Comment=Surreal platform shoot-em-up game
Exec=asylum
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/asylum" 2>/dev/null || true
	fi
}
