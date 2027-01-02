TERMUX_PKG_HOMEPAGE="https://gitlab.com/roever/toppler"
TERMUX_PKG_DESCRIPTION="Classic Nebulus-style tower climbing platformer"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.3"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/t/toppler/toppler_1.3.orig.tar.bz2"
TERMUX_PKG_DEPENDS="sdl2, sdl2-mixer, zlib"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/, fname)/, fname.c_str())/g' src/highscore.cc
	sed -i 's/^toppler\.dat:.*/toppler.dat:/; s|^src/po/%.*|src/po/%.po:|' Makefile
	touch toppler.dat
}

termux_step_configure() {
	:
}

termux_step_make() {
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CXX_BIN="${NDK_BIN}/aarch64-linux-android24-clang++" ;;
	  arm) CXX_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang++" ;;
	  x86_64) CXX_BIN="${NDK_BIN}/x86_64-linux-android24-clang++" ;;
	  i686) CXX_BIN="${NDK_BIN}/i686-linux-android24-clang++" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	PKG_CONFIG_LIBDIR="${TERMUX_PREFIX}/lib/pkgconfig" \
	make -j4 \
	  TARGET_ARCH="" \
	  CXX="${CXX_BIN}" \
	  PREFIX="${TERMUX_PREFIX}" \
	  BINDIR="${TERMUX_PREFIX}/bin" \
	  DATADIR="${TERMUX_PREFIX}/share" \
	  STATEDIR="${TERMUX_PREFIX}/var/toppler" \
	  LOCALEDIR="${TERMUX_PREFIX}/share/locale" \
	  MANDIR="${TERMUX_PREFIX}/share/man" \
	  PKGDATADIR="${TERMUX_PREFIX}/share/toppler" \
	  CXXFLAGS="-Wall -Wextra -O2 -std=c++17 ${CXXFLAGS:-}" \
	  LDFLAGS="-L${TERMUX_PREFIX}/lib ${LDFLAGS:-}"
}

termux_step_make_install() {
	make install \
	  TARGET_ARCH="" \
	  DESTDIR="${TERMUX_PKG_MASSAGEDIR}" \
	  PREFIX="${TERMUX_PREFIX}" \
	  BINDIR="${TERMUX_PREFIX}/bin" \
	  DATADIR="${TERMUX_PREFIX}/share" \
	  STATEDIR="${TERMUX_PREFIX}/var/toppler" \
	  LOCALEDIR="${TERMUX_PREFIX}/share/locale" \
	  MANDIR="${TERMUX_PREFIX}/share/man" \
	  PKGDATADIR="${TERMUX_PREFIX}/share/toppler" || exit $?
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/toppler" 2>/dev/null || true
	fi
}
