// Himalayas: official public API for remote jobs (docs: https://himalayas.app/api).
// No key needed. Every result is a remote job that is open to people living in Germany.
const SEARCHES = ['Werkstudent', 'Working Student', 'Studentische Hilfskraft'];
const API_URL = 'https://himalayas.app/jobs/api/search';
const MAX_AGE_DAYS = 50;   // skip ads listed longer ago
const MAX_PAGES = 8;       // safety limit per search (20 jobs per page)
const PAUSE = 2000;        // milliseconds between requests (stays below 30 requests per minute)
const MAX_WAIT = 120;      // longest wait in seconds if the site asks us to slow down
const SOURCE = 'Himalayas';
const isStudentJob = /werkstud|working student|studentische|studierende|student (job|assistant)/i;

const now = Date.now() / 1000;
const oldest = now - MAX_AGE_DAYS * 24 * 60 * 60;

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const problems = [];
const found = new Map();   // guid -> job (no duplicates)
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
  for (const q of SEARCHES) {
    let page = 1;
    for (; page <= MAX_PAGES; page++) {
      const { jobs } = await getJson(API_URL, { q, country: 'DE', sort: 'recent', page });
      if (!Array.isArray(jobs)) throw new Error('unexpected answer, maybe the API has changed');
      if (!jobs.length) break;
      for (const job of jobs) found.set(job.guid, job);
      if (jobs.every(job => job.pubDate < oldest)) break; // newest first: only older ads would follow
    }
    if (page > MAX_PAGES) problems.push(`"${q}": more than ${MAX_PAGES} pages, the rest was not loaded`);
  }
} catch (error) {
  problems.push(error.message);
}

const workingHours = { 'Full Time': 'full-time', 'Part Time': 'part-time', 'Intern': 'student / intern' };

const jobs = [...found.values()]
  .filter(job => isStudentJob.test(job.title))
  .filter(job => job.pubDate >= oldest && (!job.expiryDate || job.expiryDate > now))
  .map(job => ({
    json: {
      'ID': 'himalayas-' + job.guid.replace(/^https?:\/\/[^/]+\//, ''),
      'Found on': $now.toFormat('dd.MM.yyyy'),
      'Source': SOURCE,
      'Company': job.companyName,
      'Job title': job.title,
      'Location': (job.locationRestrictions || []).join(', ') || 'Worldwide',
      'Remote': 'remote',
      'Working hours': workingHours[job.employmentType] ?? job.employmentType ?? '',
      'Published on': DateTime.fromSeconds(job.pubDate, { zone: 'Europe/Berlin' }).toFormat('dd.MM.yyyy'), // same date as "Listed on" on the website
      'Link': job.applicationLink,
      _occupation: (job.categories || []).join(' ').replace(/-/g, ' '), // only used by the IT filter
    },
  }));

// The first item is a status report, so the workflow always continues, even with 0 jobs
return [{ json: { _status: { source: SOURCE, loaded: found.size, matching: jobs.length, problems } } }, ...jobs];
