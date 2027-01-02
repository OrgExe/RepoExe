TERMUX_PKG_HOMEPAGE="https://www.gamecreation.org/game/blocks-undead"
TERMUX_PKG_DESCRIPTION="Tetris Attack clone with spooky atmosphere"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/b/blocks-of-the-undead/blocks-of-the-undead_1.0.orig.tar.gz"
TERMUX_PKG_SHA256="5e243955ef680de3bea81ac6aebf060fb61cbad58583994b47ce955551f88666"
TERMUX_PKG_DEPENDS="sdl, sdl-gfx, sdl-image, sdl-mixer, sdl-ttf"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	for f in config.sub config.guess; do
	  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
	  if [ -n "$SRC" ]; then cp -f "$SRC" "./$f" && chmod +x "./$f"; fi
	done
}

termux_step_configure() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	case "${TARGET_ARCH:-aarch64}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24"; HOST_TRIPLE="aarch64-linux-android" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24"; HOST_TRIPLE="arm-linux-androideabi" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24"; HOST_TRIPLE="x86_64-linux-android" ;;
	  i686) CLANG_PREFIX="i686-linux-android24"; HOST_TRIPLE="i686-linux-android" ;;
	  *) echo "Unsupported TARGET_ARCH: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CXX="${NDK_BIN}/${CLANG_PREFIX}-clang++"
	export CPP="${CC} -E"
	export CXXCPP="${CXX} -E"
	export AR="${NDK_BIN}/llvm-ar"
	export RANLIB="${NDK_BIN}/llvm-ranlib"
	export CFLAGS="${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export CXXFLAGS="${CXXFLAGS:-} -O2 -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	cat <<EOF > "${TMPDIR:-/tmp}/sdl-config-wrap"
#!/bin/sh
exec /bin/sh "${TERMUX_PREFIX}/bin/sdl-config" "\$@"
EOF
	chmod +x "${TMPDIR:-/tmp}/sdl-config-wrap"
	export SDL_CONFIG="${TMPDIR:-/tmp}/sdl-config-wrap"
	export CONFIG_SHELL=/bin/bash
	sed -i 's|PATH="\$prefix/bin:\$prefix/usr/bin:\$PATH"|:|g; s|PATH="\$sdl_prefix/bin:\$PATH"|:|g' configure
	BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
	bash ./configure --build="${BUILD_TRIPLE}" --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin" --datadir="${TERMUX_PREFIX}/share" --with-sdl-prefix="${TERMUX_PREFIX}"
}

termux_step_make() {
	make -j"${NPROC:-2}"
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install || exit $?
	if [ ! -f "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/blocks-of-the-undead.desktop" ]; then
	  install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	  cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/blocks-of-the-undead.desktop"
[Desktop Entry]
Type=Application
Name=Blocks of the Undead
Comment=Tetris Attack clone with spooky atmosphere
Exec=BlocksOfTheUndead
Categories=Game;LogicGame;
EOF
	fi
	if command -v patchelf >/dev/null 2>&1; then
	  if readelf -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/BlocksOfTheUndead" 2>/dev/null | grep -q 'libSDL_gfx\.so\.15'; then
	    patchelf --replace-needed libSDL_gfx.so.15 libSDL_gfx.so "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/BlocksOfTheUndead"
	  fi
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/BlocksOfTheUndead" 2>/dev/null || true
	fi
}
