TERMUX_PKG_HOMEPAGE="https://sourceforge.net/projects/criticalmass/"
TERMUX_PKG_DESCRIPTION="Shoot-em-up game (Critter)"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.0.2"
TERMUX_PKG_REVISION=1
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/c/criticalmass/criticalmass_1.0.2.orig.tar.bz2"
TERMUX_PKG_SHA256="846db2d30d39e559612328594084a7aef980169948b2cfaee9fddec8ffdef724"
TERMUX_PKG_DEPENDS="sdl, sdl-image, sdl-mixer, libpng, libcurl, mesa, libglvnd, zlib"
TERMUX_PKG_BUILD_DEPENDS="mesa-dev, libglvnd-dev"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	for f in config.sub config.guess; do
	  SRC="$(find /usr/share/misc /usr/share/automake-* -name "$f" 2>/dev/null | head -n 1 || true)"
	  if [ -n "$SRC" ]; then
	    cp -f "$SRC" "./$f" && chmod +x "./$f"
	    if [ -d curl ]; then cp -f "$SRC" "curl/$f" && chmod +x "curl/$f"; fi
	  fi
	done
	sed -i 's|-lpng12|-lpng|g; s|lib_png12|lib_png|g; s|HAVE_LIBPNG12|HAVE_LIBPNG|g' configure
	sed -i 's|png->io_ptr|png_get_io_ptr(png)|g; s|_png->jmpbuf|png_jmpbuf(_png)|g' utilssdl/PNG.cpp
	if [ -f curl/configure.gnu ]; then
	  sed -i 's|--disable-ipv6|--disable-ipv6 "$@"|' curl/configure.gnu
	fi
	sed -i 's|operator<( DirectoryEntry |operator<( const DirectoryEntry |g; s|, DirectoryEntry |, const DirectoryEntry |g' tools/Packer.cpp
	sed -i '1i #include <zlib.h>' game/main.cpp
	sed -i 's|" - "__TIME__" "__DATE__|" - " __TIME__ " " __DATE__|g' game/main.cpp
	find utils utilsgl utilssdl game -type f \( -name '*.cpp' -o -name '*.hpp' \) -exec sed -i -E '/struct hash</!s/\bhash</HASH_NAMESPACE::hash</g' {} +
	cat <<'EOF' > utils/FindHash.hpp
#ifndef _HashFind_hpp_
#define _HashFind_hpp_
template< class _KeyT, class _MapT >
typename _MapT::mapped_type findHash( const _KeyT &trigger, _MapT &hashMap )
{
    typename _MapT::const_iterator ci = hashMap.find( trigger);
    return ci == hashMap.end() ? 0 : ci->second;
}
#endif
EOF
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
	export CFLAGS="${CFLAGS:-} -O2 -fcommon -Wno-implicit-function-declaration -Wno-int-conversion -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export CXXFLAGS="${CXXFLAGS:-} -O2 -std=c++03 -Wno-c++11-narrowing -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/SDL"
	export CPPFLAGS="${CPPFLAGS:-} -I${TERMUX_PREFIX}/include"
	export LDFLAGS="${LDFLAGS:-} -L${TERMUX_PREFIX}/lib -Wl,-rpath=${TERMUX_PREFIX}/lib"
	mkdir -p "${TMPDIR:-/tmp}/sdl-bin"
	cat <<EOF > "${TMPDIR:-/tmp}/sdl-bin/sdl-config"
#!/bin/sh
exec /bin/sh "${TERMUX_PREFIX}/bin/sdl-config" "\$@"
EOF
	chmod +x "${TMPDIR:-/tmp}/sdl-bin/sdl-config"
	export PATH="${TMPDIR:-/tmp}/sdl-bin:${PATH}"
	export CONFIG_SHELL=/bin/bash
	sed -i 's|PATH="\$prefix/bin:\$prefix/usr/bin:\$PATH"|:|g; s|PATH="\$sdl_prefix/bin:\$PATH"|:|g' configure
	BUILD_TRIPLE="$(sh ./config.guess 2>/dev/null || echo x86_64-linux-gnu)"
	bash ./configure --build="${BUILD_TRIPLE}" --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin" --datadir="${TERMUX_PREFIX}/share" --with-sdl-prefix="${TERMUX_PREFIX}" --disable-dyngl LIBS="${LIBS:-} -lpng -lz -lGL -lcurl -lm"
	find . -name Makefile -exec sed -i 's|-I/usr/include||g' {} +
}

termux_step_make() {
	HOST_CXX="$(command -v /usr/bin/g++ || command -v g++)"
	if [ ! -f game/resource.dat ]; then
	  mkdir -p tools/host-inc
	  touch tools/host-inc/SDL.h
	  grep -v USE_LZMA defines.h > tools/host-inc/defines.h
	  "${HOST_CXX}" -O2 -std=c++03 -Wno-c++11-narrowing -DTIMER_USE_GETTIMEOFDAY -UUSE_LZMA -include cstring -include cstdlib -include cstdio -Itools/host-inc -I. -Iutils -DHAVE_CONFIG_H -DUSE_ZLIB -o tools/Packer-host tools/Packer.cpp utils/Config.cpp utils/Endian.cpp utils/FPS.cpp utils/Random.cpp utils/R250.cpp utils/ResourceManager.cpp utils/Trace.cpp utils/Value.cpp utils/WalkDirectory.cpp utils/zStream.cpp utils/zStreamBufferImplZLib.cpp -lz
	  (cd game && ../tools/Packer-host ../data/description_file resource.dat)
	fi
	make -j"${NPROC:-2}"
}

termux_step_make_install() {
	make DESTDIR="${TERMUX_PKG_MASSAGEDIR}" install || exit $?
	if [ ! -f "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/criticalmass.desktop" ]; then
	  install -d "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	  cat <<'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/criticalmass.desktop"
[Desktop Entry]
Type=Application
Name=Critical Mass
Comment=OpenGL space shoot-em-up game
Exec=critter
Categories=Game;ArcadeGame;
EOF
	fi
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/critter" 2>/dev/null || true
	fi
}
