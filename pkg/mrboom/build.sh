TERMUX_PKG_HOMEPAGE="https://github.com/libretro/mrboom-libretro"
TERMUX_PKG_DESCRIPTION="8-player Bomberman clone with SDL2"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="5.3"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="git+https://github.com/libretro/mrboom-libretro.git"
TERMUX_PKG_GIT_BRANCH="5.3"
TERMUX_PKG_DEPENDS="sdl2, sdl2-mixer, libminizip"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	git submodule update --init --recursive
}

termux_step_configure() {
	:
}

termux_step_make() {
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64)
	    CC_BIN="${NDK_BIN}/aarch64-linux-android24-clang"
	    CXX_BIN="${NDK_BIN}/aarch64-linux-android24-clang++"
	    ;;
	  arm)
	    CC_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang"
	    CXX_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang++"
	    ;;
	  x86_64)
	    CC_BIN="${NDK_BIN}/x86_64-linux-android24-clang"
	    CXX_BIN="${NDK_BIN}/x86_64-linux-android24-clang++"
	    ;;
	  i686)
	    CC_BIN="${NDK_BIN}/i686-linux-android24-clang"
	    CXX_BIN="${NDK_BIN}/i686-linux-android24-clang++"
	    ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export CFLAGS="-O2 -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL2 -I${TERMUX_PREFIX}/include/minizip ${CFLAGS:-}"
	export CXXFLAGS="-O2 -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL2 -I${TERMUX_PREFIX}/include/minizip ${CXXFLAGS:-}"
	export LDFLAGS="-L${TERMUX_PREFIX}/lib -lSDL2 -lSDL2_mixer -lminizip -lm ${LDFLAGS:-}"
	make -j4 \
	  TARGET_ARCH="" \
	  LIBSDL2=1 \
	  CC="${CC_BIN}" \
	  CXX="${CXX_BIN}" \
	  mrboom
}

termux_step_make_install() {
	install -Dm755 mrboom "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mrboom" || exit $?
	install -Dm644 Assets/mrboom.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/mrboom.desktop"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/mrboom" 2>/dev/null || true
	fi
}
