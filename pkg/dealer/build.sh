TERMUX_PKG_HOMEPAGE="https://tracker.debian.org/pkg/dealer"
TERMUX_PKG_DESCRIPTION="Bridge hand generator"
TERMUX_PKG_LICENSE="public-domain"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="20211121+ds"
TERMUX_PKG_REVISION=2
TERMUX_PKG_SRCURL="https://deb.debian.org/debian/pool/main/d/dealer/dealer_20211121+ds.orig.tar.xz"
TERMUX_PKG_SHA256="8fae9755a3f6fdc39578a1113a3a51f5aedf1f025e900b9380a37261219300b7"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	sed -i 's/__srandom/srandom/g; s/__random/random/g' *.c *.h
}

termux_step_configure() {
	:
}

termux_step_make() {
	NDK="${NDK:-/opt/android-ndk}"
	NDK_BIN="${NDK}/toolchains/llvm/prebuilt/linux-x86_64/bin"
	ARCH_SEL="${TARGET_ARCH:-aarch64}"
	unset TARGET_ARCH
	case "${ARCH_SEL}" in
	  aarch64|arm64) CLANG_PREFIX="aarch64-linux-android24" ;;
	  arm) CLANG_PREFIX="armv7a-linux-androideabi24" ;;
	  x86_64) CLANG_PREFIX="x86_64-linux-android24" ;;
	  i686) CLANG_PREFIX="i686-linux-android24" ;;
	esac
	CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	${CC} ${CFLAGS} -O2 -I. -DNDEBUG -fcommon -std=gnu89 -Wno-implicit-function-declaration -Wno-implicit-int -o dealer dealer.c defs.c pbn.c c4.c pointcount.c rand.c srand.c ${LDFLAGS}
}

termux_step_make_install() {
	set -e
	install -Dm755 dealer "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/dealer"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/dealer" 2>/dev/null || true
	fi
}
