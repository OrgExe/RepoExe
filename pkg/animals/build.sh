TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/animals"
TERMUX_PKG_DESCRIPTION="Traditional AI animal guessing game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="202601041054Z"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/a/animals/animals_202601041054Z.orig.tar.gz"
TERMUX_PKG_SHA256="134c5507cb4336ccd3faa203ef686fab50d6c8521abd84e217c547bed5d34207"
TERMUX_PKG_DEPENDS="libsqlite"
TERMUX_PKG_BUILD_IN_SRC=true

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
	CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	${CXX} ${CXXFLAGS} -O2 -Wall -std=c++20 -I${TERMUX_PREFIX}/include "-DDbName=\"${TERMUX_PREFIX}/var/games/animals/animals.sqlite3\"" -c main.cc sqlite-stuff.cc str-conversions.cc util.cc
	${CXX} ${LDFLAGS} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -o animals main.o sqlite-stuff.o str-conversions.o util.o -lsqlite3
}

termux_step_make_install() {
	set -e
	install -Dm755 animals "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/animals"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/var/games/animals"
	if [ -f animals.6 ]; then
	  install -Dm644 animals.6 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man6/animals.6"
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/animals" 2>/dev/null || true
	fi
}
