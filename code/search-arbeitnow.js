// Arbeitnow: load the newest ads and keep remote student jobs
const API_URL = 'https://www.arbeitnow.com/api/job-board-api';
const MAX_AGE_DAYS = 50;   // skip ads posted longer ago
const MAX_PAGES = 5;       // safety limit: the API has no search, so we read the newest pages
const PAUSE = 2000;        // milliseconds between requests
const MAX_WAIT = 120;      // longest wait in seconds if the site asks us to slow down
const SOURCE = 'Arbeitnow';
const isStudentJob = /werkstud|working student|studentische|studierende|student job/i;

const oldest = Date.now() / 1000 - MAX_AGE_DAYS * 24 * 60 * 60; // created_at is in seconds

const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const problems = [];
const ads = [];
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
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { data, links } = await getJson(API_URL, { page });
    if (!Array.isArray(data)) throw new Error('unexpected answer, maybe the API has changed');
    ads.push(...data);
    if (!links?.next || !data.length) break;
    if (data.every(ad => ad.created_at < oldest)) break; // only old ads on this page, so stop here
  }
} catch (error) {
  problems.push(error.message);
}

const jobs = ads
  .filter(ad => ad.remote && isStudentJob.test(ad.title + ' ' + (ad.job_types || []).join(' ')))
  .filter(ad => ad.created_at >= oldest)
  .map(ad => ({
    json: {
      'ID': 'arbeitnow-' + ad.slug,
      'Found on': $now.toFormat('dd.MM.yyyy'),
      'Source': SOURCE,
      'Company': ad.company_name,
      'Job title': ad.title,
      'Location': ad.location,
      'Remote': 'remote',
      'Working hours': (ad.job_types || []).join(', '),
      'Published on': DateTime.fromSeconds(ad.created_at, { zone: 'Europe/Berlin' }).toFormat('dd.MM.yyyy'),
      'Link': ad.url,
      _occupation: (ad.tags || []).join(' '),
    },
  }));

return [{ json: { _status: { source: SOURCE, loaded: ads.length, matching: jobs.length, problems } } }, ...jobs];
