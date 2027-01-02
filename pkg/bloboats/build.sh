TERMUX_PKG_HOMEPAGE="http://bloboats.dy.fi/about.php"
TERMUX_PKG_DESCRIPTION="Boat racing game in the spirit of Elasto Mania or X-Moto"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.2+dfsg"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/bloboats/bloboats_1.0.2+dfsg.orig.tar.xz"
TERMUX_PKG_SHA256="2f34091dea9223cca824c7d4fa6b9e1d952ad49d82dbde98ba2233cb776418b5"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, sdl-net, mesa, libglvnd, glu"
TERMUX_PKG_BUILD_DEPENDS="mesa-dev, libglvnd-dev"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	cat <<EOF > "${TMPDIR:-/tmp}/sdl-config-wrap"
#!/bin/sh
exec /bin/sh "${TERMUX_PREFIX}/bin/sdl-config" "\$@"
EOF
	chmod +x "${TMPDIR:-/tmp}/sdl-config-wrap"
	sed -i 's|if(modes > 0)|if(modes != NULL \&\& modes != (SDL_Rect**)-1)|g' src/menu.cpp
	sed -i '/Couldn.t load sample/{n; s|exit(1);|return NULL;|;}' src/sound.cpp
	sed -i 's|if (Config.sounds) return Mix_PlayChannel(channel, chunk, loops);|if (Config.sounds \&\& chunk) return Mix_PlayChannel(channel, chunk, loops);|' src/sound.cpp
	sed -i 's|if (Config.sounds) return Mix_VolumeChunk(chunk, volume);|if (Config.sounds \&\& chunk) return Mix_VolumeChunk(chunk, volume);|' src/sound.cpp
	mkdir -p bin
	make -j"${NPROC:-2}" TARGET_ARCH="" TARGET=DEFAULT CXX_DEFAULT="${CXX}" SDLCONFIG_DEFAULT="${TMPDIR:-/tmp}/sdl-config-wrap" STRIP_DEFAULT=true PREFIX="${TERMUX_PREFIX}" DATADIR="${TERMUX_PREFIX}/share/games/bloboats/data" BINARYDIR="${TERMUX_PREFIX}/bin" CONFIGDIR="${TERMUX_PREFIX}/etc" CXXFLAGS_DEFAULT="-O2 -std=c++03 -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL -o bin/bloboats" LIBS_DEFAULT="-L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib -lSDL_image -lSDL_mixer -lSDL_net -lSDL -lGL -lGLU -lm"
}

termux_step_make_install() {
	install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/bloboats/data" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	install -m 755 bin/bloboats "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bloboats"
	if [ -f bloboats.dirs ]; then install -m 644 bloboats.dirs "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/etc/bloboats.dirs"; fi
	if [ -d data ]; then cp -R data/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/games/bloboats/data/"; fi
	cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/bloboats.desktop"
[Desktop Entry]
Type=Application
Name=Bloboats
Comment=Boat racing game in the spirit of Elasto Mania
Exec=bloboats
Categories=Game;ArcadeGame;
EOF
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bloboats" 2>/dev/null || true
	fi
}
