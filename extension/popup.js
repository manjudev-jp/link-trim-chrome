import { hostname } from './rules.js';

const $ = selector => document.querySelector(selector);
const scope = { all: 'すべて削除', chatgpt: 'ChatGPTのみ', off: '保持' };
const fieldset = $('fieldset');
const toggle = $('#toggle');
const pause = $('#pause');
const openOptions = () => chrome.runtime.openOptionsPage();
$('#options').onclick = openOptions;

function showSite(host, sites) {
  if (!host) return;
  const parent = sites.find(site => host.endsWith('.' + site));
  const excluded = sites.includes(host);
  $('#exception').hidden = false;
  $('#domain').textContent = host;
  if (parent) {
    toggle.removeAttribute('role');
    toggle.removeAttribute('aria-checked');
    toggle.setAttribute('aria-label', parent + ' の除外を設定で確認');
    toggle.title = parent + ' の設定で除外中';
    $('#toggle span').textContent = '除外設定を開く';
    toggle.onclick = openOptions;
    return;
  }
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-checked', String(excluded));
  toggle.setAttribute('aria-label', host + ' を除外');
  toggle.title = excluded ? 'このサイトの除外を解除' : 'このサイトを除外';
  $('#toggle span').textContent = excluded ? '除外中' : '除外';
  toggle.onclick = () => sync({
    type: 'save',
    changes: { sites: excluded ? sites.filter(site => site !== host) : [...sites, host] },
  });
}

async function sync(message = { type: 'read' }) {
  const focused = document.activeElement;
  fieldset.disabled = true;
  try {
    const { config, until, error } = await chrome.runtime.sendMessage(message);
    if (error) throw new Error(error);
    const paused = until > Date.now();
    $('#mode').textContent = scope[config.mode];
    $('#ids').textContent = config.extras.length ? config.extras.length + '種類を削除' : '保持';
    $('#until').hidden = !paused;
    $('#until').textContent = paused
      ? new Date(until).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }) + ' まで停止中'
      : '';
    $('#pause span').textContent = paused ? '今すぐ再開' : '15分間停止';
    pause.onclick = () => sync({ type: paused ? 'resume' : 'pause' });
    showSite(host, config.sites);
    fieldset.disabled = false;
    if (fieldset.contains(focused)) focused.focus({ preventScroll: true });
  } catch {
    $('#error').hidden = false;
  }
}

let host;
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
if (tab?.url && /^https?:/.test(tab.url)) host = hostname(new URL(tab.url).hostname);
chrome.storage.onChanged.addListener((changes, area) => {
  if (fieldset.disabled) return;
  if ((area === 'session' && changes.until) || (area === 'local' && changes.config)) sync();
});
sync();
