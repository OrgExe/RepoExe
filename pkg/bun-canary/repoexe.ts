import { defineExtras, elfTest } from '@core/types.ts';

export default defineExtras({
  heavy_build: true,
  update_strategy: 'npm',
  update_config: {
    package: 'bun',
    tag: 'canary',
    prerelease: true,
    update_source_ref: true,
  },
  section: 'devel',
  interface: 'cli',
  tags: ['devel::runtime', 'interface::commandline', 'role::program', 'implemented-in::zig'],
  test: elfTest(
    'bun',
    `  LD_LIBRARY_PATH="\${PREFIX}/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$BIN_PATH" --version
  OUT="$(LD_LIBRARY_PATH="\${PREFIX}/lib\${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$BIN_PATH" -e 'console.log(2 + 2)')"
  [ "$OUT" = "4" ]`,
  ),
});
