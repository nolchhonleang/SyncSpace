import { canTransitionTaskStatus, hasPermission, slugify } from '@syncspace/shared';

describe('shared utilities used by auth/workspaces', () => {
  it('slugifies names', () => {
    expect(slugify('Acme Labs!')).toBe('acme-labs');
  });

  it('checks workspace permissions hierarchically', () => {
    expect(hasPermission('OWNER', 'settings:manage')).toBe(true);
    expect(hasPermission('GUEST', 'tasks:manage')).toBe(false);
    expect(hasPermission('MEMBER', 'tasks:view')).toBe(true);
    expect(hasPermission('OWNER', 'files:upload')).toBe(true);
    expect(hasPermission('ADMIN', 'documents:edit')).toBe(true);
  });

  it('validates task status transitions', () => {
    expect(canTransitionTaskStatus('TODO', 'IN_PROGRESS')).toBe(true);
    expect(canTransitionTaskStatus('DONE', 'BACKLOG')).toBe(false);
  });
});
