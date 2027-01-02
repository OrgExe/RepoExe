TERMUX_PKG_HOMEPAGE="https://pr-starfighter.github.io/"
TERMUX_PKG_DESCRIPTION="2D side-scrolling space shooter game"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.4"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/s/starfighter/starfighter_2.4.orig.tar.gz"
TERMUX_PKG_SHA256="25a7bf0f3ee17c02698c71ad6469c47fe2b5a6066a62498ce2c8373d643afa46"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer, sdl2-ttf, pango"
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
	cat <<'EOF' > config.h
#define HAVE_ATEXIT 1
#define HAVE_CTYPE_H 1
#define HAVE_ERRNO_H 1
#define HAVE_INTTYPES_H 1
#define HAVE_LOCALE_H 1
#define HAVE_MALLOC 1
#define HAVE_MATH_H 1
#define HAVE_MEMORY_H 1
#define HAVE_MKDIR 1
#define HAVE_PWD_H 1
#define HAVE_STDINT_H 1
#define HAVE_STDIO_H 1
#define HAVE_STDLIB_H 1
#define HAVE_STRINGS_H 1
#define HAVE_STRING_H 1
#define HAVE_SYS_STAT_H 1
#define HAVE_SYS_TYPES_H 1
#define HAVE_TIME_H 1
#define HAVE_UNISTD_H 1
#define PACKAGE "starfighter"
#define PACKAGE_NAME "Project: Starfighter"
#define PACKAGE_VERSION "2.4"
#define STDC_HEADERS 1
#define VERSION "2.4"
EOF
	PKG_CFLAGS="$(pkg-config --cflags sdl2 SDL2_image SDL2_mixer SDL2_ttf pango)"
	PKG_LIBS="$(pkg-config --libs sdl2 SDL2_image SDL2_mixer SDL2_ttf pango)"
	"${CC_BIN}" -O2 -DHAVE_CONFIG_H \
	  -DVERSION=\"2.4\" \
	  -DDATADIR=\"${TERMUX_PREFIX}/share/starfighter\" \
	  -I. -Isrc ${PKG_CFLAGS} ${CFLAGS:-} \
	  src/*.c \
	  -o starfighter \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${PKG_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 starfighter "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/starfighter"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter/data" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter/gfx" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter/music" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter/sound"
	install -m644 data/credits.txt data/ipa_font_license.txt data/TakaoPGothic.ttf "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter/data/"
	cp -R gfx/*.png gfx/*.jpg "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter/gfx/"
	cp -R music/*.ogg music/*.mod music/*.xm music/*.it music/*.s3m "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter/music/" 2>/dev/null || true
	cp -R sound/*.ogg sound/*.wav "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter/sound/" 2>/dev/null || true
	chmod -R a+rX,g-w,o-w "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/starfighter"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/starfighter" 2>/dev/null || true
	fi
}
