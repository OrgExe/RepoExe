TERMUX_PKG_HOMEPAGE="https://www.nongnu.org/crack-attack/"
TERMUX_PKG_DESCRIPTION="OpenGL action puzzle game like Tetris Attack"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.1.14"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/c/crack-attack/crack-attack_1.1.14.orig.tar.gz"
TERMUX_PKG_SHA256="75ca48e5cf7d49a301d0d6a4f61bf38c2d30308a1d4f7adacdab002c549253e9"
TERMUX_PKG_DEPENDS="sdl, sdl-mixer, mesa, libglvnd, glu, freeglut, libxmu"
TERMUX_PKG_BUILD_DEPENDS="mesa-dev, libglvnd-dev"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	for f in config.sub config.guess; do
	  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
	  if [ -n "$SRC" ]; then cp -f "$SRC" "./$f" && chmod +x "./$f"; fi
	done
	sed -i 's|accept(connection_socket, (sockaddr \*) &address, &length)|accept(connection_socket, (sockaddr *) \&address, (socklen_t *) \&length)|g' src/Communicator.cxx
	sed -i 's#glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGBA | GLUT_DEPTH);#{ int fake_argc = 1; char *fake_argv[] = { (char *)"crack-attack", NULL }; glutInit(\&fake_argc, fake_argv); } glutInitDisplayMode(GLUT_DOUBLE | GLUT_RGBA | GLUT_DEPTH);#' src/Displayer.cxx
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
	export AR="${NDK_BIN}/llvm-ar"
	export RANLIB="${NDK_BIN}/llvm-ranlib"
	export CPPFLAGS="${CPPFLAGS:-} -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export CFLAGS="${CFLAGS:-} -O2 -fcommon -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export CXXFLAGS="${CXXFLAGS:-} -O2 -std=c++03 -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	mkdir -p "${TMPDIR:-/tmp}/sdl-bin"
	cat <<EOF > "${TMPDIR:-/tmp}/sdl-bin/sdl-config"
#!/bin/sh
exec /bin/sh "${TERMUX_PREFIX}/bin/sdl-config" "\$@"
EOF
	chmod +x "${TMPDIR:-/tmp}/sdl-bin/sdl-config"
	export PATH="${TMPDIR:-/tmp}/sdl-bin:${PATH}"
	export SDL_CONFIG="${TMPDIR:-/tmp}/sdl-bin/sdl-config"
	export CONFIG_SHELL=/bin/bash
	sed -i 's|PATH="\$prefix/bin:\$prefix/usr/bin:\$PATH"|:|g; s|PATH="\$sdl_prefix/bin:\$PATH"|:|g' configure
	BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
	bash ./configure --build="${BUILD_TRIPLE}" --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin" --datadir="${TERMUX_PREFIX}/share" --with-sdl-prefix="${TERMUX_PREFIX}" --enable-sound --disable-gtk ac_cv_file__proc_self_maps=yes
}

termux_step_make() {
	make -j"${NPROC:-2}"
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install || exit $?
	if [ ! -f "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/crack-attack.desktop" ]; then
	  install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	  cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/crack-attack.desktop"
[Desktop Entry]
Type=Application
Name=Crack Attack!
Comment=OpenGL action puzzle game like Tetris Attack
Exec=crack-attack
Categories=Game;LogicGame;
EOF
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/crack-attack" 2>/dev/null || true
	fi
}
