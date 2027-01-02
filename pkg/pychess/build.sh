TERMUX_PKG_HOMEPAGE="https://pychess.github.io/"
TERMUX_PKG_DESCRIPTION="Feature-rich GTK3 chess client with engine and online play"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="1.2.0"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="https://github.com/pychess/pychess/releases/download/1.2.0/pychess-1.2.0.tar.gz"
TERMUX_PKG_DEPENDS="python, pygobject, pycairo, python-psutil, python-greenlet, gtk3, gtksourceview4, librsvg, gstreamer, gst-python"
TERMUX_PKG_PLATFORM_INDEPENDENT=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	:
}

termux_step_make() {
	set -e
	mkdir -p vendor
	curl -fsSL "https://files.pythonhosted.org/packages/9e/c3/059298687310d527a58bb01f3b1965787ee3b40dce76752eda8b44e9a2c5/pexpect-4.9.0-py2.py3-none-any.whl" -o pexpect.whl
	unzip -q -o pexpect.whl -d vendor
	rm -f pexpect.whl

	curl -fsSL "https://files.pythonhosted.org/packages/22/a6/858897256d0deac81a172289110f31629fc4cee19b6f01283303e18c8db3/ptyprocess-0.7.0-py2.py3-none-any.whl" -o ptyprocess.whl
	unzip -q -o ptyprocess.whl -d vendor
	rm -f ptyprocess.whl

	curl -fsSL "https://files.pythonhosted.org/packages/1d/b2/f7d6a749946b0e032f322f2fa8088084717b5a1aa75432bd9496f2f58518/sqlalchemy-2.1.10-py3-none-any.whl" -o sqlalchemy.whl
	unzip -q -o sqlalchemy.whl -d vendor
	rm -f sqlalchemy.whl

	curl -fsSL "https://files.pythonhosted.org/packages/49/d3/b8441a820a491ddfc024b0b0cf0393375b75ea13866d9c66727e54c2fc80/typing_extensions-4.16.0-py3-none-any.whl" -o typing_extensions.whl
	unzip -q -o typing_extensions.whl -d vendor
	rm -f typing_extensions.whl

	curl -fsSL "https://files.pythonhosted.org/packages/eb/27/9db924cb0dbf22eade78d98fbae77790f9bf6bc729e6ab29aef9d68e4156/websockets-17.4-py3-none-any.whl" -o websockets.whl
	unzip -q -o websockets.whl -d vendor
	rm -f websockets.whl
}

termux_step_make_install() {
	set -e
	APP_DIR="${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/pychess"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin"
	mkdir -p "${APP_DIR}"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/gtksourceview-4/language-specs"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/mime/packages"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/metainfo"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/icons/hicolor/scalable/apps"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/icons/hicolor/24x24/apps"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man1"

	cp pychess "${APP_DIR}/"
	cp -r lib "${APP_DIR}/"
	cp -r vendor "${APP_DIR}/"

	for f in README.md AUTHORS ARTISTS DOCUMENTERS LICENSE TRANSLATORS pychess_book.bin eco.db; do
	  if [ -f "${f}" ]; then
	    cp "${f}" "${APP_DIR}/"
	  fi
	done

	for d in glade flags boards pieces sounds learn lang; do
	  if [ -d "${d}" ]; then
	    cp -r "${d}" "${APP_DIR}/"
	  fi
	done

	if [ -f gtksourceview-4/language-specs/pgn.lang ]; then
	  cp gtksourceview-4/language-specs/pgn.lang "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/gtksourceview-4/language-specs/pgn.lang"
	fi
	[ -f pychess.xml ] && cp pychess.xml "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/mime/packages/pychess.xml"
	[ -f pychess.metainfo.xml ] && cp pychess.metainfo.xml "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/metainfo/pychess.metainfo.xml"
	[ -f pychess.desktop ] && cp pychess.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/pychess.desktop"
	[ -f pychess.svg ] && cp pychess.svg "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/icons/hicolor/scalable/apps/pychess.svg"
	[ -f pychess.png ] && cp pychess.png "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/icons/hicolor/24x24/apps/pychess.png"
	[ -f manpages/pychess.1.gz ] && cp manpages/pychess.1.gz "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/man/man1/pychess.1.gz"

	cat << 'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pychess"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
export PYTHONPATH="${APP_PREFIX}/share/pychess/lib:${APP_PREFIX}/share/pychess/vendor${PYTHONPATH:+:${PYTHONPATH}}"
exec python3 "${APP_PREFIX}/share/pychess/pychess" "$@"
EOF
	chmod +x "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pychess"
}
