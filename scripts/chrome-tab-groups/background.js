// One click: pulls all tabs into this window and groups them by the rules in rules.json.
// rules.json is generated from config.json ("tab_groups") by sync_rules.py; edit config.json, not this file.
async function rules() {
  const r = await fetch(chrome.runtime.getURL('rules.json'));
  return r.json(); // [{name, color, match: ['text a URL contains', ...]}]
}

chrome.action.onClicked.addListener(async (clicked) => {
  const target = clicked.windowId;
  const all = await chrome.tabs.query({ windowType: 'normal' });
  for (const { name, color, match } of await rules()) {
    const ids = all.filter(t => match.some(k => (t.url || '').includes(k))).map(t => t.id);
    if (!ids.length) continue;
    await chrome.tabs.ungroup(ids).catch(() => {});
    await chrome.tabs.move(ids, { windowId: target, index: -1 });
    const gid = await chrome.tabs.group({ tabIds: ids, createProperties: { windowId: target } });
    await chrome.tabGroups.update(gid, { title: name, color });
  }
  // Tabs that match no rule stay where they are, ungrouped.
});
