TERMUX_PKG_HOMEPAGE="https://njw.name/spout/"
TERMUX_PKG_DESCRIPTION="Simple monochrome cave-flying arcade game"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.4"
TERMUX_PKG_REVISION=4
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/s/spout/spout_1.4.orig.tar.bz2"
TERMUX_PKG_SHA256="4d9423a6f10cd436576aec906a8e6f4614d4313babdad1c6be3a199c3cc5fc7a"
TERMUX_PKG_DEPENDS="sdl"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	cp -f config.def.h config.h
	sed -i '1i #include <stdint.h>' spout.c
	sed -i 's/unsigned long/uint32_t/g' spout.c
	sed -i -e 's/\btime\b/game_time/g' -e 's/"game_time:/"time:/g' spout.c
}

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
	SDL_CFLAGS="$(pkg-config --cflags sdl 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL")"
	"${CC_BIN}" -std=gnu99 -O2 -Wall -DVERSION=\"1.4\" \
	  -I. ${SDL_CFLAGS} ${CFLAGS:-} \
	  spout.c -o spout \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 spout "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/spout"
	sed 's/VERSION/1.4/g' spout.1 > spout.1.tmp
	install -Dm644 spout.1.tmp "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man1/spout.1"
	rm -f spout.1.tmp
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/spout" 2>/dev/null || true
	fi
}
