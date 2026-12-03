import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractScopeKeyFromUri,
  inferRemoteScopeFromSummariesOrItems,
  resolveUsageScopeKey,
} from '../src/daemon/telemetry-scope.mjs';

test('Issue #244: plus signs in local paths do not create remote scopes', () => {
  for (const uri of [
    '/home/alice/work/blog+demo',
    'file:///home/alice/work/blog+demo',
    'file:///C:/work/wsl+notes',
    'C:\\work\\ssh-remote+prod',
    'file:///home/alice/work/blog%2Bdemo',
  ]) {
    assert.equal(extractScopeKeyFromUri(uri), '', uri);
  }
  const localRecords = [{ workspace: 'file:///home/alice/work/blog+demo' }];
  assert.equal(inferRemoteScopeFromSummariesOrItems(localRecords), '');
  assert.equal(resolveUsageScopeKey({ summaries: localRecords }), 'local');
});

test('Issue #244: explicit remote URIs and remoteAuthority stay supported', () => {
  assert.equal(
    extractScopeKeyFromUri('vscode-remote://ssh-remote+prod-gpu/home/dev/repo'),
    'ssh:prod-gpu'
  );
  assert.equal(
    extractScopeKeyFromUri('vscode-remote://wsl+Ubuntu/home/dev/repo'),
    'remote:wsl-ubuntu'
  );
  assert.equal(
    extractScopeKeyFromUri('vscode-file://vscode-app/workbench.html?remoteAuthority=ssh-remote%2Bml-node-1'),
    'ssh:ml-node-1'
  );
  assert.equal(
    inferRemoteScopeFromSummariesOrItems([
      { workspaces: [{ workspaceFolderAbsoluteUri: 'vscode-remote://ssh-remote+prod-gpu/home/dev/repo' }] },
    ]),
    'ssh:prod-gpu'
  );
});
