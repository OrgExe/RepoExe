TERMUX_PKG_HOMEPAGE="https://dossizola.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Isola board game with nice graphics"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/d/dossizola/dossizola_1.0.orig.tar.gz"
TERMUX_PKG_SHA256="14169c2f6dc2132c32a2bef6bc449615bcc802dc31bab7b8c5ec306f2612ecc0"
TERMUX_PKG_DEPENDS="sdl, sdl-image"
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
	sed -i 's|strcat (imgpath, "/images/");|strcpy (imgpath, DATADIR "/images/");|g' dossizola/main.c
	sed -i 's|strcpy (imgpath, "./images/");|strcpy (imgpath, DATADIR "/images/");|g' dossizola/main.c
	sed -i 's|int\[\]\[\]|int[][YCASEMAX+2]|g' dossizola/isola.h
	sed -i 's|^int FPS;|extern int FPS;|; s|^char imgpath \[128\];|extern char imgpath [128];|; s|^char fichier \[160\];|extern char fichier [160];|' dossizola/isola.h
	printf '\nint FPS;\nchar imgpath [128];\nchar fichier [160];\n' >> dossizola/main.c
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image")"
	"${CC_BIN}" -O2 -fcommon -Wno-implicit-function-declaration -DDATADIR=\"${TERMUX_PREFIX}/share/dossizola\" \
	  -Idossizola ${SDL_CFLAGS} ${CFLAGS:-} \
	  dossizola/menu.c dossizola/jeu.c dossizola/ia.c dossizola/fct.c dossizola/main.c \
	  -o dossizola-bin \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 dossizola-bin "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/dossizola"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/dossizola/images"
	cp -R dossizola/images/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/dossizola/images/"
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/dossizola"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/dossizola" 2>/dev/null || true
	fi
}
