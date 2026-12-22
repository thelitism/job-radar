// Compare with the sheet and keep only jobs that are not in it yet
const rows = $input.all().map(i => i.json).filter(r => Object.keys(r).length);
// If the sheet could not be read, add nothing. Otherwise every job would be added a second time.
// "Build Discord message" sends the warning.
if (rows.length && !('ID' in rows[0] && 'Company' in rows[0] && 'Job title' in rows[0])) return [];

// Same job from two sources? Compare company + title without "GmbH", "(m/w/d)" and special characters
const keyOf = job => {
  const clean = text => String(text ?? '').toLowerCase()
    .replace(/\((?:[mwfdxi*]|div\.?)(?:\s*[\/|]\s*(?:[mwfdxi*]|div\.?))+\)|\((?:gn|all genders)\)/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const company = clean(job['Company']).replace(/\b(gmbh|mbh|ag|se|kg|ug|co|group)\b/g, ' ').replace(/\s+/g, ' ').trim();
  return `${company}|${clean(job['Job title'])}`;
};
const knownIds = new Set(rows.map(r => String(r['ID'])));
const knownKeys = new Set(rows.map(keyOf)); // catches the same job coming from another source

// Text from other websites must never run as a formula in the sheet
const asText = value => /^[=+@-]/.test(value) ? `'${value}` : value;

return $('Filter IT jobs').all()
  .filter(({ json }) => json['ID'] && !knownIds.has(json['ID']) && !knownKeys.has(keyOf(json)))
  .map(({ json }) => ({ json: Object.fromEntries(Object.entries(json).map(([name, value]) => [name, asText(value)])) }));
