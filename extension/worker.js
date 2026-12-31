import { buildRules, navigation, settings } from './rules.js';

const dnr = chrome.declarativeNetRequest;
const resumeAlarm = 'resume-cleaning';

async function pauseUntil(until) {
  const paused = until > Date.now();
  const exception = { id: 999, priority: 200, action: { type: 'allow' }, condition: navigation };
  if (paused) await chrome.alarms.create(resumeAlarm, { when: until });
  await dnr.updateSessionRules({ removeRuleIds: [999], addRules: paused ? [exception] : [] });
  await chrome.storage.session.set({ until: paused ? until : 0 });
  if (!paused) await chrome.alarms.clear(resumeAlarm);
  await chrome.action.setBadgeText({ text: paused ? 'Ⅱ' : '' });
}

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
  let { until = 0 } = await chrome.storage.session.get('until');
  if (message.type === 'init') await replaceRules(config);
  if (message.type === 'pause') until = Date.now() + 15 * 60 * 1000;
  if (message.type === 'resume' || until <= Date.now()) until = 0;
  if (['init', 'pause', 'resume', 'alarm'].includes(message.type)) await pauseUntil(until);
  if (message.type === 'save') {
    const next = settings({ ...config, ...message.changes });
    await replaceRules(next);
    try {
      await chrome.storage.local.set({ config: next });
    } catch (error) {
      await replaceRules(config);
      throw error;
    }
    return { config: next, until };
  }
  return { config, until };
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
chrome.alarms.onAlarm.addListener(alarm => {
  if (alarm.name === resumeAlarm) enqueue({ type: 'alarm' });
});
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id) return;
  enqueue(message).then(reply, error => reply({ error: error.message }));
  return true;
});
