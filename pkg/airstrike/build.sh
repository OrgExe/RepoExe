TERMUX_PKG_HOMEPAGE="https://icculus.org/airstrike/"
TERMUX_PKG_DESCRIPTION="2D dogfight game in the tradition of Biplanes"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="0.99+1.0pre6a"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/a/airstrike/airstrike_0.99+1.0pre6a.orig.tar.gz"
TERMUX_PKG_SHA256="bbc52e48b3f293b0ffd8ffe0b0fd9da9d5b3886561fc3bb16f858e797823d78b"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's|#define ROOT_CONFIG_FILE "airstrikerc"|#define ROOT_CONFIG_FILE "'"${TERMUX_PREFIX}"'/etc/airstrikerc"|g' src/config.h
	sed -i 's|datapath "data"|datapath "'"${TERMUX_PREFIX}"'/share/airstrike/data"|g' airstrikerc
	sed -i 's|datapath "./data"|datapath "'"${TERMUX_PREFIX}"'/share/airstrike/data"|g' airstrikerc
	grep -q "${TERMUX_PREFIX}/share/airstrike/data" airstrikerc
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
	SDL_CFLAGS="$(pkg-config --cflags sdl SDL_image SDL_mixer 2>/dev/null || echo "-I${TERMUX_PREFIX}/include/SDL -D_GNU_SOURCE=1 -D_REENTRANT")"
	SDL_LIBS="$(pkg-config --libs sdl SDL_image SDL_mixer 2>/dev/null || echo "-L${TERMUX_PREFIX}/lib -lSDL -lSDL_image -lSDL_mixer")"
	CFILES="$(find src -name '*.c' | sort)"
	"${CC_BIN}" -O2 -DUSE_SOUND -DINLINE=inline \
	  -Isrc -Isrc/sprite -Isrc/support ${SDL_CFLAGS} ${CFLAGS:-} \
	  ${CFILES} \
	  -o airstrike \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${SDL_LIBS} -lm
}

termux_step_make_install() {
	install -Dm755 airstrike "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/airstrike.bin"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/airstrike"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
cd "${APP_PREFIX}/share/airstrike" && exec "${APP_PREFIX}/bin/airstrike.bin" "$@"
EOF
	chmod 755 "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/airstrike"
	install -Dm644 airstrikerc "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc/airstrikerc"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/airstrike/data"
	cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/airstrike/data/"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/airstrike.desktop"
[Desktop Entry]
Type=Application
Name=Airstrike
Comment=2D biplane dogfight game
Exec=airstrike
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/airstrike.bin" 2>/dev/null || true
	fi
}
