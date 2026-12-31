import { hostname, trackers } from './rules.js';

const $ = selector => document.querySelector(selector);
const fieldset = $('fieldset');
const status = $('#status');
const site = $('#site');
let config;
$('#version').textContent = 'v' + chrome.runtime.getManifest().version;

for (const [key, provider] of Object.entries(trackers)) {
  const label = document.createElement('label');
  const code = document.createElement('code');
  code.textContent = key;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('role', 'switch');
  input.value = key;
  label.append(provider, code, input);
  $('#extras').append(label);
}

function render() {
  for (const input of document.querySelectorAll('[name=mode]')) {
    input.checked = input.value === config.mode;
  }
  $('#count').textContent = config.sites.length + '件';
  $('#bulk').textContent = config.extras.length === Object.keys(trackers).length
    ? 'すべてオフ' : 'すべてオン';
  for (const input of document.querySelectorAll('#extras input')) {
    input.checked = config.extras.includes(input.value);
  }
  $('#sites').replaceChildren();
  for (const [index, host] of config.sites.entries()) {
    const row = document.createElement('div');
    const remove = document.createElement('button');
    remove.textContent = '解除';
    remove.setAttribute('aria-label', host + ' の除外を解除');
    remove.addEventListener('click', async () => {
      await update({ sites: config.sites.filter(s => s !== host) });
      const buttons = document.querySelectorAll('#sites button');
      (buttons[index] ?? buttons[index - 1] ?? site).focus();
      validateSite(false);
    });
    row.append(host, remove);
    $('#sites').append(row);
  }
}

async function update(changes) {
  const focused = document.activeElement;
  fieldset.disabled = true;
  try {
    const result = await chrome.runtime.sendMessage({ type: changes ? 'save' : 'read', changes });
    if (result.error) throw new Error(result.error);
    config = result.config;
    status.textContent = changes ? '保存しました' : 'このブラウザに自動保存';
    status.classList.remove('error');
    return true;
  } catch {
    status.textContent = '設定を読み書きできません。再読み込みしてください。';
    status.classList.add('error');
    return false;
  } finally {
    if (config) {
      render();
      fieldset.disabled = false;
      focused?.focus({ preventScroll: true });
    }
  }
}

$('#bulk').onclick = () => {
  const keys = Object.keys(trackers);
  update({ extras: config.extras.length === keys.length ? [] : keys });
};

fieldset.addEventListener('change', ({ target }) => {
  if (target.name === 'mode') update({ mode: target.value });
  if (target.type === 'checkbox') {
    update({ extras: [...document.querySelectorAll('#extras :checked')].map(i => i.value) });
  }
});
function validateSite(required) {
  const host = hostname(site.value);
  let error = '';
  if (site.value.trim() || required) {
    if (!host) error = 'ドメインまたはURLを入力してください。';
    else if (config.sites.includes(host)) error = 'このサイトはすでに登録されています。';
  }
  $('#validation').textContent = error;
  site.setAttribute('aria-invalid', String(Boolean(error)));
  return error ? null : host;
}

site.oninput = () => {
  if (site.getAttribute('aria-invalid') === 'true') validateSite(false);
};
site.onblur = () => { if (!fieldset.disabled) validateSite(false); };
$('form').onsubmit = async event => {
  event.preventDefault();
  const host = validateSite(true);
  if (host && await update({ sites: [...config.sites, host] })) site.value = '';
  site.focus();
};
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.config && !fieldset.disabled) {
    config = changes.config.newValue;
    render();
  }
});
update();
