// Working Student Jobs: official free API for student jobs in Germany (docs: https://www.workingstudentjobs.de/developers).
// No key needed. Two searches: remote jobs everywhere, and hybrid IT jobs near home.
const API_URL = 'https://www.workingstudentjobs.de/api/v1/jobs';
const SEARCHES = [
  { remote: 'remote' },
  { remote: 'hybrid', field: 'tech' }, // only kept if the job is in one of the HYBRID_STATES
];
const HYBRID_STATES = ['NW'];  // NW = Nordrhein-Westfalen. Use [] to get remote jobs only
const MAX_AGE_DAYS = 50;       // skip ads posted longer ago
const MAX_PAGES = 10;          // safety limit per search (300 jobs per page)
const PAUSE = 2000;            // milliseconds between requests (below 30 per minute, the limit is 60)
const MAX_WAIT = 120;          // longest wait in seconds if the site asks us to slow down
const SOURCE = 'Working Student Jobs';

const now = Date.now();
const oldest = now - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
const isTooOld = job => new Date(job.posted_at).getTime() < oldest;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const problems = [];
const found = new Map();       // id -> job (no duplicates)
let requests = 0;

// One request. If the site is busy (429 or 5xx), wait as long as it asks and try once more.
// After any other answer, or if the wait would be too long, leave this source alone until the next run.
const getJson = async (url, qs) => {
  for (let attempt = 1; ; attempt++) {
    if (requests++) await wait(PAUSE);
    const { statusCode, headers, body } = await this.helpers.httpRequest({
      method: 'GET', url, qs, json: true, timeout: 30000,
      returnFullResponse: true, ignoreHttpStatusErrors: true,
    });
    if (statusCode === 200) return body;
    const seconds = Number(headers['retry-after']) || 60;
    const isBusy = statusCode === 429 || statusCode >= 500;
    if (!isBusy || attempt === 2 || seconds > MAX_WAIT) throw new Error(`HTTP ${statusCode}, stopped until the next run`);
    await wait(seconds * 1000);
  }
};

try {
  for (const search of SEARCHES) {
    if (search.remote === 'hybrid' && !HYBRID_STATES.length) continue;
    let url = API_URL;
    let query = { type: 'working_student', limit: 300, ref: 'job-radar', ...search };
    for (let page = 1; url; page++) {
      if (page > MAX_PAGES) { problems.push(`${search.remote}: more than ${MAX_PAGES} pages, the rest was not loaded`); break; }
      const { data, links } = await getJson(url, query);
      if (!Array.isArray(data)) throw new Error('unexpected answer, maybe the API has changed');
      for (const job of data) found.set(job.id, job);
      if (data.length && data.every(isTooOld)) break; // only old ads on this page, so stop here
      url = links?.next; // complete address of the next page, empty on the last page
      query = undefined;
    }
  }
} catch (error) {
  problems.push(error.message);
}

const hoursOf = job => {
  const { min, max } = job.details?.hours_per_week ?? {};
  if (!min && !max) return 'working student';
  return (min && max && min !== max ? `${min}-${max}` : `${max || min}`) + ' h/week';
};

const jobs = [...found.values()]
  .filter(job => job.working_mode === 'remote' || HYBRID_STATES.includes(job.location?.state_code))
  .filter(job => !isTooOld(job))
  .filter(job => !job.expires_at || new Date(job.expires_at).getTime() > now)
  .map(job => ({
    json: {
      'ID': 'wsj-' + job.id,
      'Found on': $now.toFormat('dd.MM.yyyy'),
      'Source': SOURCE,
      'Company': job.company?.name ?? '',
      'Job title': job.title,
      'Location': job.location?.city ?? 'Germany',
      'Remote': job.working_mode === 'remote' ? 'remote' : 'home office possible',
      'Working hours': hoursOf(job),
      'Published on': DateTime.fromISO(job.posted_at, { zone: 'Europe/Berlin' }).toFormat('dd.MM.yyyy'),
      'Link': job.url,
      _occupation: `${job.field === 'tech' ? 'software' : ''} ${job.sub_field ?? ''}`, // only used by the IT filter
    },
  }));

// The first item is a status report, so the workflow always continues, even with 0 jobs
return [{ json: { _status: { source: SOURCE, loaded: found.size, matching: jobs.length, problems } } }, ...jobs];
