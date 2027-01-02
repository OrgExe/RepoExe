TERMUX_PKG_HOMEPAGE=https://www.chiark.greenend.org.uk/~ian/adns/
TERMUX_PKG_DESCRIPTION="Asynchronous-capable DNS client library and utilities"
TERMUX_PKG_LICENSE="GPL-3.0"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION=1.7.0
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL=https://deb.debian.org/debian/pool/main/a/adns/adns_${TERMUX_PKG_VERSION}.orig.tar.xz
TERMUX_PKG_SHA256=6090eb3be6f053726bcadec12794577a18384f0cdb08d77c9da1bf02acbd4f97
TERMUX_PKG_BUILD_IN_SRC=true
TERMUX_PKG_EXTRA_CONFIGURE_ARGS="--enable-dynamic=elf"

termux_step_pre_configure() {
	sed -i 's|if (!proto) { r= ENOPROTOOPT; goto x_free; }|/* fallback to IPPROTO_UDP on Android Bionic */|g' src/setup.c
	sed -i 's|SOCK_DGRAM,proto->p_proto|SOCK_DGRAM,proto ? proto->p_proto : IPPROTO_UDP|g' src/setup.c
	sed -i "s|/etc/resolv.conf|${TERMUX_PREFIX}/etc/resolv.conf|g; s|/etc/resolv-adns.conf|${TERMUX_PREFIX}/etc/resolv-adns.conf|g" src/setup.c
	sed -i 's|if (!proto) {|if (0) {|g; s|SOCK_STREAM, proto->p_proto|SOCK_STREAM, proto ? proto->p_proto : IPPROTO_TCP|g' src/event.c
	CFLAGS+=" -fPIC"
}

termux_step_make_install() {
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" \
		"${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib" \
		"${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/include"
	make install DESTDIR="" \
		bindir="${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin" \
		libdir="${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/lib" \
		includedir="${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/include"
}
