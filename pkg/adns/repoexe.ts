import { defineExtras, elfTest } from '@core/types.ts';

export default defineExtras({
  section: 'libs',
  interface: 'cli',
  tags: ['role::shared-lib', 'protocol::dns'],
  test: elfTest('adnshost'),
});
