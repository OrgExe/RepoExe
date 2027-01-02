TERMUX_PKG_HOMEPAGE="https://pysolfc.sourceforge.io/"
TERMUX_PKG_DESCRIPTION="Collection of more than 1200 solitaire card games"
TERMUX_PKG_LICENSE="GPL-3.0-or-later"
TERMUX_PKG_MAINTAINER="@SjnExe"
TERMUX_PKG_VERSION="3.7.0"
TERMUX_PKG_REVISION=3
TERMUX_PKG_SRCURL="git+https://github.com/shlomif/PySolFC.git"
TERMUX_PKG_GIT_BRANCH="pysolfc-3.7.0"
TERMUX_PKG_DEPENDS="python, python-tkinter, python-pillow"
TERMUX_PKG_PLATFORM_INDEPENDENT=true
TERMUX_PKG_BUILD_IN_SRC=true

termux_step_configure() {
	python3 - << 'EOF'
with open('pysollib/settings.py', 'r', encoding='utf-8') as f:
    src = f.read()
target = "    DATA_DIRS = ["
replacement = "    DATA_DIRS = [\n        os.environ.get('PREFIX', '/data/data/com.termux/files/usr') + '/share/PySolFC',"
if target not in src:
    raise SystemExit('Failed to locate DATA_DIRS in pysollib/settings.py')
with open('pysollib/settings.py', 'w', encoding='utf-8') as f:
    f.write(src.replace(target, replacement, 1))
EOF
}

termux_step_make() {
	set -e
	mkdir -p vendor
	curl -fsSL "https://files.pythonhosted.org/packages/64/b4/17d4b0b2a2dc85a6df63d1157e028ed19f90d4cd97c36717afef2bc2f395/attrs-26.1.0-py3-none-any.whl" -o attrs.whl
	unzip -q -o attrs.whl -d vendor
	rm -f attrs.whl

	curl -fsSL "https://files.pythonhosted.org/packages/a6/c4/0679472c60052c27efa612b4cd3ddd2a23e885dcdc73461781d2c802d39e/configobj-5.0.9-py2.py3-none-any.whl" -o configobj.whl
	unzip -q -o configobj.whl -d vendor
	rm -f configobj.whl

	curl -fsSL "https://files.pythonhosted.org/packages/b8/83/b14bf5b2c8a8c6e6d793c0ebd292e8d82c20e9ee8104045087a1cabc6399/pysol_cards-0.24.0.tar.gz" | tar -xz -C vendor --strip-components=1 pysol_cards-0.24.0/pysol_cards

	# Generate data/html from html-src (Makefile rules target)
	(cd html-src && PYTHONPATH="..:../vendor" python3 - << 'EOF'
import runpy, sys, types

class _Stub:
    def __init__(self, *a, **kw): pass
    def __getattr__(self, n): return _Stub
    def __call__(self, *a, **kw): return _Stub()
    def __or__(self, o): return _Stub
    def __ror__(self, o): return _Stub

class _Mod(types.ModuleType):
    __path__ = []
    def __getattr__(self, name):
        if name.startswith('__'):
            raise AttributeError(name)
        if name in ('ttk', 'messagebox', 'font', 'filedialog', 'colorchooser', 'simpledialog', 'scrolledtext', 'constants', 'Image', 'ImageTk'):
            m = _Mod(f"{self.__name__}.{name}")
            sys.modules[m.__name__] = m
            return m
        return _Stub

for mod in (
    'tkinter', 'tkinter.ttk', 'tkinter.messagebox', 'tkinter.font',
    'tkinter.filedialog', 'tkinter.colorchooser', 'tkinter.simpledialog',
    'tkinter.scrolledtext', 'tkinter.constants',
    'PIL', 'PIL.Image', 'PIL.ImageTk',
):
    sys.modules[mod] = _Mod(mod)

runpy.run_path('./gen-html.py', run_name='__main__')
EOF
	)
	cp -r html-src/images html-src/html
	rm -rf data/html
	mv html-src/html data/html

	# Bundle minimal cardsets required at startup (fatal_no_cardsets)
	curl -fsSL "https://sourceforge.net/projects/pysolfc/files/PySolFC-Cardsets/minimal/PySolFC-Cardsets--Minimal-3.1.0.tar.xz/download" | tar -xJ --strip-components=1 -C data --wildcards 'PySolFC-Cardsets--Minimal-3.1.0/cardset-*'
}

termux_step_make_install() {
	set -e
	APP_DIR="${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/PySolFC"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin"
	mkdir -p "${APP_DIR}"
	mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications"

	cp pysol.py "${APP_DIR}/"
	cp -r pysollib "${APP_DIR}/"
	cp -r vendor "${APP_DIR}/"

	mkdir -p "${APP_DIR}/data"
	for d in html images sound tiles toolbar themes tcl; do
	  if [ -d "data/${d}" ]; then
	    cp -r "data/${d}" "${APP_DIR}/data/"
	  fi
	done
	for d in data/cardset-*; do
	  if [ -d "${d}" ]; then
	    cp -r "${d}" "${APP_DIR}/data/"
	  fi
	done
	if [ -f data/pysolfc.glade ]; then
	  cp data/pysolfc.glade "${APP_DIR}/data/"
	fi

	if [ -d locale ]; then
	  mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/locale"
	  cp -r locale/* "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/locale/"
	fi

	for icon_dir in data/images/icons/*; do
	  if [ -d "${icon_dir}" ] && [ -f "${icon_dir}/pysol.png" ]; then
	    size="$(basename "${icon_dir}")"
	    mkdir -p "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/icons/hicolor/${size}/apps"
	    cp "${icon_dir}/pysol.png" "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/icons/hicolor/${size}/apps/pysol.png"
	  fi
	done

	cp data/pysol.desktop "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/share/applications/pysol.desktop"

	cat << 'EOF' > "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pysol.py"
#!/data/data/com.termux/files/usr/bin/sh
APP_PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
export PYTHONPATH="${APP_PREFIX}/share/PySolFC:${APP_PREFIX}/share/PySolFC/vendor${PYTHONPATH:+:${PYTHONPATH}}"
exec python3 "${APP_PREFIX}/share/PySolFC/pysol.py" "$@"
EOF
	chmod +x "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pysol.py"
	ln -sf pysol.py "${TERMUX_PKG_MASSAGEDIR}${TERMUX_PREFIX}/bin/pysol"
}
