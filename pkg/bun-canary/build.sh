TERMUX_PKG_HOMEPAGE=https://bun.com
TERMUX_PKG_DESCRIPTION="Incredibly fast JavaScript runtime, bundler, test runner, and package manager (Canary)"
TERMUX_PKG_LICENSE="MIT"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION=1.5.0-canary.20270101.1
TERMUX_PKG_SRCURL=git+https://github.com/oven-sh/bun.git
TERMUX_PKG_GIT_BRANCH=2d6f191b6b6a40ca90b883b990938958513160f8
TERMUX_PKG_DEPENDS="libicu"
TERMUX_PKG_CONFLICTS="bun"
TERMUX_PKG_REPLACES="bun"
TERMUX_PKG_PROVIDES="bun"
TERMUX_PKG_BLACKLISTED_ARCHES="arm, i686"
TERMUX_PKG_AUTO_UPDATE=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_pre_configure() {
	WK_VER="$(sed -nE 's/.*WEBKIT_VERSION = "([^"]+)".*/\1/p' scripts/build/deps/webkit.ts)"
	if [ -z "${WK_VER}" ]; then
		echo "Error: Failed to determine WEBKIT_VERSION" >&2
		exit 1
	fi
	case "${WK_VER}" in
		autobuild-*) WK_TAG="${WK_VER}" ;;
		*) WK_TAG="autobuild-${WK_VER}" ;;
	esac
	if [ ! -d vendor/WebKit ]; then
		mkdir -p vendor
		git clone --depth 1 --branch "${WK_TAG}" --single-branch https://github.com/oven-sh/WebKit.git vendor/WebKit
	fi

	WTF_ASSERTIONS="vendor/WebKit/Source/WTF/wtf/Assertions.h"
	if [ -f "${WTF_ASSERTIONS}" ] && ! grep -q '!OS(ANDROID)' "${WTF_ASSERTIONS}"; then
		sed -i 's@#if COMPILER(CLANG) && (ENABLE(DEVELOPER_MODE) || !(PLATFORM(GTK) || PLATFORM(WPE)))@#if COMPILER(CLANG) \&\& !OS(ANDROID) \&\& (ENABLE(DEVELOPER_MODE) || !(PLATFORM(GTK) || PLATFORM(WPE)))@' "${WTF_ASSERTIONS}"
	fi
}

termux_step_configure() {
	:
}

termux_step_make() {
	export BUN_TOOLCHAIN_LLVM="${NDK:-/opt/android-ndk}/toolchains/llvm/prebuilt/linux-x86_64"
	export PATH="${BUN_TOOLCHAIN_LLVM}/bin:${PATH}"

	case "${TERMUX_ARCH}" in
		aarch64) BUN_ARCH="aarch64" ;;
		x86_64) BUN_ARCH="x64" ;;
		*) echo "Unsupported architecture: ${TERMUX_ARCH}" >&2; exit 1 ;;
	esac

	export CMAKE_BUILD_PARALLEL_LEVEL="$(nproc)"
	export CARGO_BUILD_JOBS="$(nproc)"
	export BUN_ANDROID_ICU_ROOT="${TERMUX_PREFIX}"

	rustup toolchain install
	bun install --frozen-lockfile || bun install
	bun run build:release \
		--abi=android \
		--arch="${BUN_ARCH}" \
		--android-ndk="${NDK:-/opt/android-ndk}" \
		--webkit=local \
		--canary=true \
		--lto=on
}

termux_step_make_install() {
	install -Dm755 build/release/bun "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bun"
	ln -sf bun "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/bunx"
	install -Dm644 completions/bun.bash \
		"${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/bash-completion/completions/bun"
	install -Dm644 completions/bun.zsh \
		"${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/zsh/site-functions/_bun"
	install -Dm644 completions/bun.fish \
		"${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/fish/vendor_completions.d/bun.fish"
}
