// Build the Discord messages (max. 2000 characters each, so long lists are split)
const LIMIT = 1900;
const MAX_JOBS = 30;
const escape = t => String(t ?? '').replace(/([*_~`|\\])/g, '\\$1');

const jobs = $('Keep only new jobs').isExecuted ? $('Keep only new jobs').all().map(i => i.json) : [];
const { _statuses: statuses } = $('Filter IT jobs').first().json;
const isRemote = job => /remote/i.test(job['Remote']); // "home office possible" does not count
const remoteJobs = jobs.filter(isRemote).length;

// Problems with Google Sheets
const textOf = error => typeof error === 'string' ? error : error?.message ?? 'unknown error';
const sheetProblems = [];
const firstRow = $input.first()?.json ?? {};
if (Object.keys(firstRow).length && !('ID' in firstRow && 'Company' in firstRow && 'Job title' in firstRow)) {
  sheetProblems.push(`The sheet could not be read, so nothing was added: ${firstRow.error ? textOf(firstRow.error) : 'ID, Company or Job title is missing in the first row'}`);
}
const addError = jobs.length && $('Add to sheet').isExecuted && $('Add to sheet').all().find(i => i.json.error)?.json.error;
if (addError) sheetProblems.push(`The new jobs could not be saved in the sheet: ${textOf(addError)}`);

const hasProblems = sheetProblems.length > 0 || statuses.some(s => s.problems.length);

const lines = [jobs.length
  ? `🎯 **Job Radar:** ${jobs.length} new job(s), ${remoteJobs} of them remote`
  : hasProblems ? '⚠️ **Job Radar:** 0 new jobs, but there were problems (see below)'
  : '✅ **Job Radar:** 0 new jobs today, everything is running'];

for (const p of sheetProblems) lines.push(`⚠️ Google Sheets: ${escape(p).slice(0, 400)}`);
for (const j of jobs.slice(0, MAX_JOBS)) {
  const mark = isRemote(j) ? '🏠' : '•';
  lines.push(`${mark} **${escape(j['Job title']).slice(0, 200)}** – ${escape(j['Company']).slice(0, 100)}\n<${j['Link']}>`);
}
if (jobs.length > MAX_JOBS) lines.push(`… and ${jobs.length - MAX_JOBS} more in the sheet.`);

lines.push('-# ' + statuses.map(s => `${s.source}: ${s.loaded} loaded, ${s.matching} matching`).join(' · '));
for (const s of statuses) {
  for (const p of s.problems) lines.push(`⚠️ ${s.source}: ${escape(p).slice(0, 300)}`);
}

const messages = [];
let current = '';
for (const line of lines) {
  if (current && current.length + line.length + 1 > LIMIT) { messages.push(current); current = ''; }
  current += (current ? '\n' : '') + line;
}
messages.push(current);
return messages.map(content => ({ json: { content } }));
