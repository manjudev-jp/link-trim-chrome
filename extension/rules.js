export const trackers = {
  gclid: 'Google 広告',
  fbclid: 'Facebook・Instagram',
  msclkid: 'Microsoft 広告',
  ttclid: 'TikTok 広告',
  twclid: 'X 広告',
};

export const defaults = { mode: 'all', extras: [], sites: [] };

export function hostname(input) {
  const value = input.trim();
  if (!value || /[\s*@\\]/.test(value)) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
    const host = url.hostname.replace(/\.$/, '');
    return host && !host.includes('..') && !host.startsWith('.') ? host : null;
  } catch {
    return null;
  }
}

export function settings(input = {}) {
  return {
    mode: ['all', 'chatgpt', 'off'].includes(input.mode) ? input.mode : defaults.mode,
    extras: Object.keys(trackers).filter(key => input.extras?.includes(key)),
    sites: [...new Set((input.sites || []).map(hostname).filter(Boolean))].sort(),
  };
}

export const navigation = { resourceTypes: ['main_frame'], requestMethods: ['get'] };

// A higher priority allow rule bypasses every redirect in this extension.
// Keep groups small to fit Chrome's compiled RE2 rule size limit.
const protectedPatterns = [
  '^https?://(?:localhost|127(?:[.][0-9]+){3}|\\[::1\\])[:/]',
  '^https?://(?:login|signin|auth|accounts|sso|oauth)[.]',
  ...[
    'log-?in|sign-?in|auth|oauth2?|authorize',
    'callback|sso|saml2?|openid-connect|magic-link',
  ].map(paths => '^https?://[^/?#]+/(?:[^?#]*/)?(?:' + paths + ')(?:[/?#.]|$)'),
  ...[
    'client_id|response_type|redirect_uri|code_challenge|code_verifier|nonce',
    'state|code|id_token|access_token|token|auth_token|session_state|ticket',
    'samlrequest|samlresponse|relaystate|assertion|return_url|continue',
    'signature|sig|signed|hmac|hash|key-pair-id|policy|x-amz-signature|x-goog-signature',
  ].map(keys => '^https?://[^?#]*\\?(?:[^#]*&)?(?:' + keys + ')(?:[=&#]|$)'),
];

export function buildRules(config) {
  const { mode, extras, sites } = settings(config);
  const rules = [];
  const condition = { ...navigation };
  if (sites.length) condition.excludedRequestDomains = sites;
  function strip(id, key, caseSensitive = false) {
    // Keep all unrelated bytes intact, including repeated keys, '+' and '%20'.
    const patterns = [
      [String.raw`^(https?://[^?#]*\?(?:[^#]*?&)?)(?:${key}&)+`, '\\1'],
      [String.raw`^(https?://[^?#]*\?[^#]*?)&${key}(#|$)`, '\\1\\2'],
      [String.raw`^(https?://[^?#]*)\?${key}(#|$)`, '\\1\\2'],
    ];
    patterns.forEach(([regexFilter, regexSubstitution], index) => {
      rules.push({
        id: id + index, priority: 3 - index,
        action: { type: 'redirect', redirect: { regexSubstitution } },
        condition: { ...condition, regexFilter, isUrlFilterCaseSensitive: caseSensitive },
      });
    });
  }
  if (mode === 'all') strip(10, 'utm_[^&#=]*(?:=[^&#]*)?');
  if (mode === 'chatgpt') strip(10, 'utm_source=chatgpt\\.com', true);
  if (extras.length) strip(20, '(?:' + extras.join('|') + ')(?:=[^&#]*)?');
  if (rules.length) {
    protectedPatterns.forEach((regexFilter, index) => rules.push({
      id: 100 + index, priority: 100,
      action: { type: 'allow' },
      condition: { ...navigation, regexFilter, isUrlFilterCaseSensitive: false },
    }));
  }
  return rules;
}
