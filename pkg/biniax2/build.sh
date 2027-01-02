TERMUX_PKG_HOMEPAGE="https://biniax.com/"
TERMUX_PKG_DESCRIPTION="Logic game with arcade and tactics modes"
TERMUX_PKG_LICENSE="Zlib"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.30"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/biniax2/biniax2_1.30.orig.tar.gz"
TERMUX_PKG_SHA256="2c09f6f0a5fe453a409d990d72a964636ee91ca91daac99f0db861b8f42531bf"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	set -e
	NDK_BIN="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CC_BIN="${NDK_BIN}/aarch64-linux-android24-clang" ;;
	  arm) CC_BIN="${NDK_BIN}/armv7a-linux-androideabi24-clang" ;;
	  x86_64) CC_BIN="${NDK_BIN}/x86_64-linux-android24-clang" ;;
	  i686) CC_BIN="${NDK_BIN}/i686-linux-android24-clang" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	sed -i "s|\"data/|\"${TERMUX_PREFIX}/share/biniax2/|g" biniax.c desktop/*.c
	sed -i "s|^BNX_INP _Inp;|extern BNX_INP _Inp;|" desktop/inp.h
	printf "\nBNX_INP _Inp;\n" >> desktop/inp.c
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
	"${CC_BIN}" -O2 -fcommon -I. -Idesktop ${SDL_CFLAGS} ${CFLAGS:-} \
	  biniax.c hof.c desktop/cfg.c desktop/gfx.c desktop/snd.c desktop/inp.c desktop/sys.c \
	  -o biniax2 \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 biniax2 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/biniax2"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/biniax2"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/biniax2/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/biniax2"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/biniax2" 2>/dev/null || true
	fi
}
