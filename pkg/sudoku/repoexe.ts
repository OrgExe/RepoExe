import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'tui',
  tags: ['game::puzzle', 'interface::text-mode', 'uitoolkit::ncurses', 'role::program'],
  update_strategy: 'git_tag',
  test: `BIN_PATH=""
if [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/sudoku" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/sudoku"
elif [ -x "\${PREFIX}/bin/sudoku" ]; then
  BIN_PATH="\${PREFIX}/bin/sudoku"
else
  BIN_PATH="$(command -v sudoku 2>/dev/null || true)"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: sudoku executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" || exit 1
HOST_ARCH="$(uname -m)"
ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" | awk -F: '/Machine:/ {print $2}')" || exit 1
if { [ "$HOST_ARCH" = "x86_64" ] && echo "$ELF_MACHINE" | grep -qi "X86-64"; } ||    { { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; }; then
  TMP_DIR="$(mktemp -d)"
  trap 'rm -rf "$TMP_DIR"' EXIT
  OUT="$(cd "$TMP_DIR" && "$BIN_PATH" -w 2>&1 || true)"
  if [ ! -f "$TMP_DIR/template" ] && ! echo "$OUT" | grep -q "cannot be redirected"; then
    echo "$OUT" >&2
    exit 1
  fi
fi
`,
});
