// Keep IT jobs and remove duplicates (same company + same title).
// The three search nodes only deliver student jobs, so this is not checked again here.
const SOURCES = ['Himalayas', 'Arbeitnow', 'Working Student Jobs'];
const isDualStudy = /duales? stud|dual stud/i;

// Short words must match exactly (upper case), otherwise "IT" would also match "mit"
const itShort = /(?<![A-Za-z])(IT|KI|AI|GenAI|ML|QA|SAP|UX|UI|SQL|ERP|CRM|API|LLM|RPA|ITSM)(?![A-Za-z])/;
const itWords = new RegExp([
  'informati[ck]', 'software', 'programmier', 'developer', 'entwickler',
  '(web|app|software|spiele|game|java|python|backend|frontend|plattform|system)[- ]?(entwicklung|development)',
  'full[- ]?stack', 'front[- ]?end', 'back[- ]?end', 'cloud', 'devops', 'kubernetes', 'linux',
  '\\bdata\\b', 'daten(analy|bank|wissenschaft|verarbeitung|engineer|management)', 'analytics', 'business intelligence',
  'machine learning', 'deep learning', 'künstliche intelligenz', 'artificial intelligence', 'computer vision',
  'cyber', 'informationssicherheit', 'security', 'netzwerk(technik|admin)', 'system(admin|engineer|integrat)',
  'automatisierung', 'automation', 'robotik', 'robotics', 'python', '\\bjava', 'typescript', 'c\\+\\+', 'c#', '\\.net\\b',
  '\\bunity\\b', '\\bunreal\\b', 'godot', '\\bgam(e|es|ing)\\b', 'spieleentwick', 'embedded', 'firmware', 'algorithm',
  // IT support and administration
  '\\bit[-_ ]?(support|service|mitarbeiter|administrat|techni|help|consult|operations)', '(first|second|third|1st|2nd|3rd)[- ]?level',
  'help[- ]?desk', 'service[- ]?desk', '(tech|technical|technischer?|user|anwender|application)[- ]?(customer[- ]?)?support',
  'anwendungsbetreu', 'application management', 'microsoft 365', '\\bm365\\b', 'sharepoint', 'active directory',
  // automation, AI and testing
  'power (automate|platform|apps|bi)\\b', '\\bn8n\\b', 'zapier', 'uipath', 'chatbot', '\\bprompt', 'agentic', 'generative',
  'reinforcement learning', 'penetration ?test', 'pentest', 'test ?(engineer|automation|management)', 'software[- ]testing',
  'web ?(design|analy)', 'wordpress', 'scrum',
  'softwaretest', 'testautomat', '\\btester', 'digitalisierung', 'low[- ]?code', 'no[- ]?code',
].join('|'), 'i');

const isIt = job => {
  const text = `${job['Job title']} ${job._occupation || ''}`;
  return itShort.test(text) || itWords.test(text);
};

// Same job from two sources? Compare company + title without "GmbH", "(m/w/d)" and special characters
const keyOf = job => {
  const clean = text => String(text ?? '').toLowerCase()
    .replace(/\((?:[mwfdxi*]|div\.?)(?:\s*[\/|]\s*(?:[mwfdxi*]|div\.?))+\)|\((?:gn|all genders)\)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const company = clean(job['Company']).replace(/\b(gmbh|mbh|ag|se|kg|ug|co|group)\b/g, ' ').replace(/\s+/g, ' ').trim();
  return `${company}|${clean(job['Job title'])}`;
};

const statuses = [];
const seen = new Map();
for (const { json } of $input.all()) {
  if (json._status) statuses.push(json._status);
  if (!json['ID'] || isDualStudy.test(json['Job title']) || !isIt(json)) continue;
  const key = keyOf(json);
  if (!seen.has(key)) seen.set(key, json); // the sources deliver remote jobs first, so the remote version is kept
}

// A source that crashed or found nothing at all must not look like a quiet day
for (const source of SOURCES) {
  const status = statuses.find(s => s.source === source);
  if (!status) statuses.push({ source, loaded: 0, matching: 0, problems: ['the search stopped with an error, please open this node in n8n'] });
  else if (!status.loaded && !status.problems.length) status.problems.push('0 ads loaded, maybe the API has changed');
}

const jobs = [...seen.values()].map(({ _occupation, ...job }) => ({ json: job }));
return [{ json: { _statuses: statuses } }, ...jobs];
