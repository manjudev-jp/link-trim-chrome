import { buildRules, settings } from './rules.js';

const dnr = chrome.declarativeNetRequest;

async function replaceRules(config) {
  const previous = await dnr.getDynamicRules();
  await dnr.updateDynamicRules({
    removeRuleIds: previous.map(rule => rule.id),
    addRules: buildRules(config),
  });
}

async function readConfig() {
  return settings((await chrome.storage.local.get('config')).config);
}

async function handle(message) {
  const config = await readConfig();
  if (message.type === 'init') await replaceRules(config);
  if (message.type === 'save') {
    const next = settings({ ...config, ...message.changes });
    await replaceRules(next);
    try {
      await chrome.storage.local.set({ config: next });
    } catch (error) {
      await replaceRules(config);
      throw error;
    }
    return { config: next };
  }
  return { config };
}

// Serialize writes from the options page and popup even if both are open.
let pending = Promise.resolve();
function enqueue(message) {
  const job = pending.then(() => handle(message));
  pending = job.catch(error => console.error(error.message));
  return job;
}

chrome.runtime.onInstalled.addListener(() => enqueue({ type: 'init' }));
chrome.runtime.onStartup.addListener(() => enqueue({ type: 'init' }));
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  enqueue(message).then(reply, error => reply({ error: error.message }));
  return true;
});
