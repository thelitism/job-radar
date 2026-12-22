# Job Radar

An n8n workflow that looks for remote and hybrid IT working student jobs (*Werkstudent*) in Germany for me every day at 10:00 (German time), saves new ones in a private Google Sheet and sends them to my private Discord server.

I built it for practice, and because checking several job boards by hand every day takes a lot of time and shows the same ads again and again.

This is a personal, non-commercial project. I only use it for my own job search.

## How it works

```mermaid
flowchart LR
    T[Every day at 10:00] --> S[Settings]
    S --> A[Himalayas API]
    S --> B[Arbeitnow API]
    S --> C[Working Student Jobs API]
    A --> F[Filter IT jobs<br/>remove duplicates]
    B --> F
    C --> F
    F --> R[Read sheet]
    R --> N[Keep only new jobs]
    N --> G[(Google Sheets)]
    R --> M[Build message]
    M --> D[Discord]
```

1. **Search:** three job APIs are searched for student jobs. Ads older than 50 days are skipped.
2. **Filter:** only IT jobs are kept, using a keyword filter on the title and category. Dual study programmes are removed.
3. **Remove duplicates:** company and title are compared without additions such as "GmbH" or "(m/w/d)", so the same job from two sources appears once.
4. **Save:** only jobs that are not in the sheet yet are added.
5. **Notify:** Discord gets the list of new jobs and a short status for each source.

The filter is made of fixed rules. There is no AI model inside the workflow.

### When something goes wrong

- If one source fails, the other two still run, and Discord shows a warning.
- If a site is busy (HTTP 429 or 5xx), the workflow waits as long as the site asks (up to 2 minutes) and tries once more. If that does not help, it leaves the source alone until the next run.
- If the sheet cannot be read, nothing is added, so there are no duplicate rows.
- If a source returns 0 ads, this is reported too, because it may mean that the API has changed.
- Text from the job boards that starts like a formula is saved as plain text in the sheet.

## Data sources

| Source | Used for |
| --- | --- |
| [Himalayas](https://himalayas.app/api) | Remote jobs open to people in Germany |
| [Arbeitnow](https://www.arbeitnow.com/blog/job-board-api) | Remote student jobs among the newest ads |
| [Working Student Jobs](https://www.workingstudentjobs.de/developers) | Remote jobs in Germany and hybrid IT jobs in North Rhine-Westphalia |

I only use official public APIs, and no website is scraped whatsoever. The workflow waits 2 seconds between requests to the same source. The job ads belong to these sites and these sites only, so this repository contains no job data. If you use the workflow, please read the terms of each source and keep your sheet strictly private.

## Setup

You need [n8n](https://docs.n8n.io/), a Google account and a Discord server where you can create a webhook.

1. Start n8n, for example with `npx n8n` (in Windows PowerShell: `npx.cmd -y n8n`), and import [`job-radar.json`](job-radar.json).
2. Create a Google Sheet with a tab named `Stellen` ("jobs"). Put these headers in the first row, one per column:

   `ID`, `Found on`, `Source`, `Company`, `Job title`, `Location`, `Remote`, `Working hours`, `Published on`, `Link`

   You can add your own columns after these, for example `Status`.
3. Open the **Settings** node and paste the address of your sheet and your Discord webhook URL.
4. Connect your Google account in the **Read sheet** and **Add to sheet** nodes.
5. Run it once with **Start manually**, then activate the workflow. n8n must be running at 10:00 for the daily run.

> **Warning:** after setup, the workflow in your n8n contains your sheet address and webhook URL. Remove both of them before you share an export.

### Settings you may want to change

| Setting | Where | Default |
| --- | --- | --- |
| `MAX_AGE_DAYS` | the three search nodes | 50 days |
| `HYBRID_STATES` | Search Working Student Jobs | `['NW']`, use `[]` for remote jobs only |
| `MAX_PAGES` | the three search nodes | 8, 5 and 10 respectively |
| `itWords`, `itShort` | Filter IT jobs | IT keywords in German and English |

## Files

- [`job-radar.json`](job-radar.json): the complete workflow, ready to import
- [`code/`](code): the JavaScript of the code nodes, copied from the workflow so that it is easier to read

## Known limits

- The Arbeitnow API has no keyword search, so the workflow only reads the newest pages and filters them itself. After a long break, some ads might go missing...
- The filter only sees the title and category, not the full ad. Some unsuitable jobs still get through and have to be sorted out by hand.

## How it was made

This is my first automation project ever. I defined the requirements, chose the rules for sources and filters, set up n8n, Google Sheets and Discord, and tested the workflow with live data. The code was written with the help of Claude by Anthropic.
