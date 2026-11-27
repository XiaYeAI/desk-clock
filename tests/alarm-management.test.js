const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const indexPath = path.join(__dirname, '..', 'index.html');

function loadPageScript() {
  const html = fs.readFileSync(indexPath, 'utf8');
  const scriptStart = html.lastIndexOf('<script>');
  const scriptEnd = html.indexOf('</script>', scriptStart);
  const script = html.slice(scriptStart + '<script>'.length, scriptEnd);
  const elements = new Map();
  const deletedIds = [];
  let nativeConfirmCalled = false;

  const document = {
    addEventListener() {},
    getElementById(id) {
      if (!elements.has(id)) {
        elements.set(id, {
          classList: { add() {}, remove() {} },
          nextElementSibling: null,
          style: {},
          textContent: '',
          value: '',
          focus() {},
        });
      }
      return elements.get(id);
    },
    querySelectorAll() {
      return [];
    },
    querySelector() {
      return null;
    },
  };
  const window = {
    confirm() {
      nativeConfirmCalled = true;
      return true;
    },
    deleteTimeBlock(id) {
      deletedIds.push(id);
    },
    getTimeSettings() {
      return [{ id: 'clock-a', task: '测试闹钟' }];
    },
  };
  const context = vm.createContext({
    Date,
    console,
    document,
    setInterval() {},
    window,
  });

  vm.runInContext(script, context);
  context.renderTimeBlockList = () => {};
  context.renderTimeline = () => {};
  return { context, deletedIds, elements, get nativeConfirmCalled() { return nativeConfirmCalled; } };
}

test('删除闹钟在页面内确认，取消不删除，确认后才删除', () => {
  const page = loadPageScript();

  page.context.removeTimeBlock('clock-a');

  assert.equal(page.nativeConfirmCalled, false);
  assert.equal(page.deletedIds.length, 0);
  assert.equal(page.elements.get('delete-confirm-modal').style.display, 'flex');

  page.context.closeDeleteConfirmModal();
  assert.equal(page.deletedIds.length, 0);

  page.context.removeTimeBlock('clock-a');
  page.context.confirmDeleteTimeBlock();
  assert.deepEqual(page.deletedIds, ['clock-a']);
  assert.equal(page.elements.get('delete-confirm-modal').style.display, 'none');
});

test('创建、编辑和删除共用的页面入口命名为闹钟管理', () => {
  const html = fs.readFileSync(indexPath, 'utf8');

  assert.match(html, /switchTab\('input'\)">闹钟管理<\/button>/);
  assert.doesNotMatch(html, /switchTab\('input'\)">创建时间块<\/button>/);
});
