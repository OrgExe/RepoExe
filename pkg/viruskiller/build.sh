TERMUX_PKG_HOMEPAGE="http://www.parallelrealities.co.uk/projects/virusKiller.php"
TERMUX_PKG_DESCRIPTION="Game about viruses invading your computer"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.03-1+dfsg1"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/v/viruskiller/viruskiller_1.03-1+dfsg1.orig.tar.gz"
TERMUX_PKG_SHA256="b2861cfabbd799f885bcfbb3cbca88b08246eb5734e0a6f44dabcd0a1858ae4d"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, sdl-net, sdl-ttf, zlib"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i '/^static inline void strlcat(/d; /^static inline void strlcpy(/d' src/headers.h 2>/dev/null || true
	sed -i '1i #include <unistd.h>' src/main.cpp
	sed -i '/atexit(cleanup);/a\	if (chdir(PAKLOCATION) != 0) {}' src/main.cpp
	sed -i 's/SDLNet_TCP_Recv(socket, in, 512);/int _vk_n = SDLNet_TCP_Recv(socket, in, 511); if (_vk_n <= 0) { SDLNet_TCP_Close(socket); close(); return 0; } in[_vk_n] = 0;/' src/CMedalServer.cpp
	sed -i 's/sscanf(token, "%[*]s %d %\[\^\\n\\r\]", &response, message);/if (sscanf(token, "%*s %d %127[^\\n\\r]", \&response, message) != 2) break;/' src/CMedalServer.cpp
	sed -i 's|userHome = pass->pw_dir;|userHome = pass ? pass->pw_dir : getenv("HOME");|' src/init.cpp
	sed -i 's|if (pass == NULL)|if (pass == NULL \&\& getenv("HOME") == NULL)|' src/init.cpp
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
	PKG_CFLAGS="$(pkg-config --cflags sdl SDL_mixer SDL_image SDL_ttf SDL_net)"
	PKG_LIBS="$(pkg-config --libs sdl SDL_mixer SDL_image SDL_ttf SDL_net)"
	SRCS="$(find src -name '*.cpp' ! -name 'pak.cpp' | sort)"
	"${CXX_BIN}" -O2 -Wno-error -DVERSION=1.03 -DRELEASE=1 -DUSEPAK=0 \
	  -DPAKNAME='"viruskiller.pak"' \
	  -DPAKLOCATION=\"${TERMUX_PREFIX}/share/viruskiller/\" \
	  -DSAFEDIR=\"${TERMUX_PREFIX}/tmp/\" \
	  -DUNIX -DGAMEPLAYMANUAL=\"${TERMUX_PREFIX}/share/doc/viruskiller/manual.html\" \
	  -DMEDAL_SERVER_HOST='"www.parallelrealities.co.uk"' \
	  -DMEDAL_SERVER_PORT=80 \
	  -Isrc ${PKG_CFLAGS} ${CXXFLAGS:-} \
	  ${SRCS} \
	  -o viruskiller \
	  -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib ${LDFLAGS:-} ${PKG_LIBS} -lz -lm
}

termux_step_make_install() {
	install -Dm755 viruskiller "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/viruskiller"
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/viruskiller"
	cp -R data gfx "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/viruskiller/"
	if [ -d sound ]; then cp -R sound "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/viruskiller/"; fi
	if [ -d music ]; then cp -R music "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/viruskiller/"; fi
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/viruskiller.desktop"
[Desktop Entry]
Type=Application
Name=Virus Killer
Comment=Arcade game about viruses invading your computer
Exec=viruskiller
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/viruskiller" 2>/dev/null || true
	fi
}
