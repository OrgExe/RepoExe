import { defineExtras } from '@core/types.ts';

export default defineExtras({
  section: 'games',
  interface: 'cli',
  tags: ['game::board', 'interface::commandline', 'role::program', 'implemented-in::c++'],
  update_strategy: 'git_tag',
  test: `BIN_PATH="$(command -v leelaz 2>/dev/null || true)"
if [ -z "$BIN_PATH" ] && [ -n "\${DESTDIR}" ] && [ -x "\${DESTDIR}\${PREFIX}/bin/leelaz" ]; then
  BIN_PATH="\${DESTDIR}\${PREFIX}/bin/leelaz"
elif [ -z "$BIN_PATH" ] && [ -x "\${PREFIX}/bin/leelaz" ]; then
  BIN_PATH="\${PREFIX}/bin/leelaz"
fi
if [ -z "$BIN_PATH" ]; then
  echo "Error: leelaz executable not found" >&2
  exit 1
fi
env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH"
HOST_ARCH="$(uname -m)"
ELF_MACHINE="$(env -u LD_LIBRARY_PATH readelf -h "$BIN_PATH" | awk -F: '/Machine:/ {print $2}')"
if { [ "$HOST_ARCH" = "x86_64" ] && echo "$ELF_MACHINE" | grep -qi "X86-64"; } || \\
   { { [ "$HOST_ARCH" = "aarch64" ] || [ "$HOST_ARCH" = "arm64" ]; } && echo "$ELF_MACHINE" | grep -qi "AArch64"; }; then
  if [ -e "\${PREFIX}/lib/libboost_program_options.so" ]; then
    LD_LIBRARY_PATH="\${PREFIX}/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$BIN_PATH" --help >/dev/null
  fi
fi
`,
  resources: {
    zram: 0,
    swap: 2,
    free_space: true,
    tmpfs: 2,
  },
});
