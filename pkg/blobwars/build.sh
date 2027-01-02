TERMUX_PKG_HOMEPAGE="http://blobwars.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Platform shooting game"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="2.00"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/blobwars/blobwars_2.00.orig.tar.gz"
TERMUX_PKG_SHA256="c406279f6cdf2aed3c6edb8d8be16efeda0217494acd525f39ee2bd3e77e4a99"
TERMUX_PKG_DEPENDS="sdl2, sdl2-image, sdl2-mixer, sdl2-net, sdl2-ttf, zlib"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/ -Werror//g' Makefile
	sed -i '/^static inline void strlcat(/d; /^static inline void strlcpy(/d' src/headers.h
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
	PKG_CFLAGS="$(pkg-config --cflags sdl2 SDL2_mixer SDL2_image SDL2_ttf SDL2_net)"
	PKG_LIBS="$(pkg-config --libs sdl2 SDL2_mixer SDL2_image SDL2_ttf SDL2_net)"
	make -j4 blobwars \
	  CXX="${CXX_BIN}" \
	  PREFIX="${TERMUX_PREFIX}" \
	  DATADIR="${TERMUX_PREFIX}/share/blobwars/" \
	  DOCDIR="${TERMUX_PREFIX}/share/doc/blobwars/" \
	  LOCALEDIR="${TERMUX_PREFIX}/share/locale/" \
	  USEPAK=0 \
	  CXXFLAGS="-O2 -Wno-error ${PKG_CFLAGS} -DVERSION=2.00 -DRELEASE=1 -DUSEPAK=0 -DPAKNAME='\"blobwars.pak\"' -DPAKLOCATION='\"${TERMUX_PREFIX}/share/blobwars/\"' -DUNIX -DGAMEPLAYMANUAL='\"${TERMUX_PREFIX}/share/doc/blobwars/index.html\"' -DLOCALEDIR='\"${TERMUX_PREFIX}/share/locale/\"' -DMEDAL_SERVER_HOST='\"www.parallelrealities.co.uk\"' -DMEDAL_SERVER_PORT=80 ${CXXFLAGS:-}" \
	  LIBS="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${PKG_LIBS} -lz -lm"
}

termux_step_make_install() {
	install -Dm755 blobwars "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/blobwars"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/blobwars"
	cp -R data gfx sound music "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/blobwars/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/blobwars.desktop"
[Desktop Entry]
Type=Application
Name=Blob Wars
Comment=Platform shooting game
Exec=blobwars
Categories=Game;ActionGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/blobwars" 2>/dev/null || true
	fi
}
