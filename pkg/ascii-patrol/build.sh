TERMUX_PKG_HOMEPAGE="https://github.com/msokalski/ascii-patrol"
TERMUX_PKG_DESCRIPTION="ASCII Moon Patrol arcade game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.7"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="git+https://github.com/msokalski/ascii-patrol.git"
TERMUX_PKG_GIT_BRANCH="1.7"
TERMUX_PKG_DEPENDS="libx11, libxi, libxfixes, pulseaudio"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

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
	TARGET_ARCH="" make -j4 \
	  CXX="${CXX_BIN}" \
	  LD="${CXX_BIN}" \
	  CXXFLAGS="-Wno-multichar -Wno-c++11-narrowing -O3 -D NIX -I${TERMUX_PREFIX}/include ${CXXFLAGS:-}" \
	  LDFLAGS="-L${TERMUX_PREFIX}/lib ${LDFLAGS:-}" \
	  LIBS="-L${TERMUX_PREFIX}/lib -lX11 -lXi -lpulse"
}

termux_step_make_install() {
	install -Dm755 asciipat "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/asciipat"
	ln -sf asciipat "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/ascii-patrol"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	sed "s|^Icon=.*|Icon=ascii-patrol|" snap/gui/ascii-patrol.desktop > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/ascii-patrol.desktop"
	chmod 644 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/ascii-patrol.desktop"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/asciipat" 2>/dev/null || true
	fi
}
