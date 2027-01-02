TERMUX_PKG_HOMEPAGE="https://www.schwardtnet.de/alienblaster/"
TERMUX_PKG_DESCRIPTION="Action-loaded 2D arcade shooter"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1.0"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/a/alienblaster/alienblaster_1.1.0.orig.tar.gz"
TERMUX_PKG_SHA256="c4081548c05acdd92df4d721c556f6f2c18a60e2bf5c513cb18690ad9d769980"
TERMUX_PKG_DEPENDS="sdl, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	grep -rl '"\./\(images\|sound\|cfg\)/' src/ | xargs -r sed -i 's|"\./\(images\|sound\|cfg\)/|"'"${TERMUX_PREFIX}"'/share/alienblaster/\1/|g'
	sed -i 's|=\./\(images\|sound\)/|='"${TERMUX_PREFIX}"'/share/alienblaster/\1/|g; s|=\(images\|sound\)/|='"${TERMUX_PREFIX}"'/share/alienblaster/\1/|g' cfg/*.cfg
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
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_mixer")"
	"${CXX_BIN}" -O2 -D_GNU_SOURCE \
	  -Isrc ${SDL_CFLAGS} ${CXXFLAGS:-} \
	  src/*.cc \
	  -o alienBlaster \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 alienBlaster "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/alienblaster.bin"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/alienblaster"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
cd "${APP_PREFIX}/share/alienblaster" && exec "${APP_PREFIX}/bin/alienblaster.bin" "$@"
EOF
	chmod 755 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/alienblaster"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/alienblaster"
	cp -R images sound cfg "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/alienblaster/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/alienblaster.desktop"
[Desktop Entry]
Type=Application
Name=Alien Blaster
Comment=Action-loaded 2D arcade shooter
Exec=alienblaster
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/alienblaster.bin" 2>/dev/null || true
	fi
}
