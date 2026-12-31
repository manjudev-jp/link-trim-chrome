import { hostname } from './rules.js';

const $ = selector => document.querySelector(selector);
$('#options').onclick = () => chrome.runtime.openOptionsPage();

let host;
const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
if (tab?.url && /^https?:/.test(tab.url)) host = hostname(new URL(tab.url).hostname);

async function sync(message = { type: 'read' }) {
  $('fieldset').disabled = true;
  try {
    const { config, until, error } = await chrome.runtime.sendMessage(message);
    if (error) throw new Error(error);
    const paused = until > Date.now();
    const scope = { all: 'すべてのUTMを削除', chatgpt: 'ChatGPTのみ削除', off: 'UTMを保持' };
    const extra = config.extras.length ? '広告ID ' + config.extras.length + '種類を削除' : '広告IDを保持';
    $('#mode').textContent = paused
      ? new Date(until).toLocaleTimeString('ja-JP', { hour: '2-digit', minute: '2-digit' }) + ' まで一時停止中'
      : scope[config.mode] + ' ・ ' + extra;
    $('#pause').textContent = paused ? '今すぐ再開' : '15分間停止';
    $('#pause').onclick = () => sync({ type: paused ? 'resume' : 'pause' });
    if (host) {
      const excluded = config.sites.find(s => host === s || host.endsWith('.' + s));
      const inherited = excluded && excluded !== host;
      $('#exception').hidden = false;
      $('strong').textContent = host;
      $('#toggle').textContent = inherited ? excluded + ' の除外を設定で確認'
        : excluded ? 'このサイトの除外を解除' : 'このサイトを除外';
      $('#toggle').onclick = () => {
        if (inherited) return chrome.runtime.openOptionsPage();
        const sites = excluded ? config.sites.filter(s => s !== host) : [...config.sites, host];
        return sync({ type: 'save', changes: { sites } });
      };
    }
    $('fieldset').disabled = false;
  } catch {
    $('#mode').textContent = '設定を反映できません。開き直してください。';
    $('#mode').classList.add('error');
  }
}

chrome.storage.session.onChanged.addListener(() => {
  if (!$('fieldset').disabled) sync();
});
sync();
