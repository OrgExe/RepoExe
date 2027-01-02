TERMUX_PKG_HOMEPAGE="https://nettoe.sourceforge.net/"
TERMUX_PKG_DESCRIPTION="Networked version of Tic Tac Toe for the console"
TERMUX_PKG_LICENSE="GPL-2.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.5.1"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="git+https://salsa.debian.org/games-team/nettoe.git"
TERMUX_PKG_GIT_BRANCH="upstream/1.5.1"
TERMUX_PKG_DEPENDS="ncurses"
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	python3 - << 'EOF'
import glob

guard = """#ifdef __ANDROID__
#define setuid(x) (0)
#define setgid(x) (0)
#define seteuid(x) (0)
#define setegid(x) (0)
#endif
"""

patched_files = 0
for path in sorted(glob.glob('src/*.c')):
    with open(path, 'r', encoding='utf-8') as f:
        src = f.read()
    # Android seccomp kills setuid/setgid/seteuid/setegid (setresuid/setresgid) with SIGSYS.
    # Define macros after <unistd.h> so libc prototypes remain intact.
    if '#include <unistd.h>' in src:
        src = src.replace('#include <unistd.h>', '#include <unistd.h>\n' + guard, 1)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(src)
        patched_files += 1
if patched_files == 0:
    raise SystemExit('Expected #include <unistd.h> in nettoe src/*.c, found none')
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
	esac
	export CC="${NDK_BIN}/${CLANG_PREFIX}-clang"
	export CFLAGS="${CFLAGS} -fcommon -I${TERMUX_PREFIX}/include -I${TERMUX_PREFIX}/include/ncursesw"
	export LDFLAGS="${LDFLAGS} -L${TERMUX_PREFIX}/lib"
	export LIBS="-lncursesw"
	./configure --host="${HOST_TRIPLE}" --prefix="${TERMUX_PREFIX}" --bindir="${TERMUX_PREFIX}/bin"
}

termux_step_make() {
	make -j4
}

termux_step_make_install() {
	set -e
	make install DESTDIR="${TERMUX_PKG_MASSAGEDIR}"
	if command -v termux-elf-cleaner >/dev/null 2>&1; then
	  termux-elf-cleaner "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/nettoe" 2>/dev/null || true
	fi
}
