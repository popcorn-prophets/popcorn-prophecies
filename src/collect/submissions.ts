import { z } from "zod";
import { parseDate } from "../lib/dates.ts";
import { fetchJson, fetchText } from "../lib/http.ts";
import { readEventDetails } from "../lib/page.ts";
import type { Collected, Config } from "../lib/schema.ts";

const issueSchema = z.object({
  number: z.number(),
  html_url: z.string(),
  body: z.string().nullable(),
  state_reason: z.string().nullish(),
  author_association: z.string(),
  user: z.object({ login: z.string() }).nullable(),
  pull_request: z.unknown().optional(),
});
export type Issue = z.infer<typeof issueSchema>;

export type Submissions = {
  events: Collected[];
  /** Issues closed as "not planned". */
  withdrawn: number[];
  warnings: string[];
};

/** Reads an issue form body, where each field is a heading and its answer. */
export function parseForm(body: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const section of body.replace(/\r/g, "").split(/^### /m).slice(1)) {
    const [label = "", ...rest] = section.split("\n");
    const value = rest.join("\n").trim();
    if (value && value !== "_No response_") fields.set(label.trim(), value);
  }
  return fields;
}

const TYPES = {
  Hackathon: "hackathon",
  CTF: "ctf",
  Contest: "contest",
} as const;
const MODES = {
  "In-person": "in-person",
  Online: "online",
  Hybrid: "hybrid",
} as const;
const AUDIENCES = {
  Anyone: "anyone",
  "College students": "college",
  "High school students": "high_school",
  Professionals: "professionals",
} as const;

export function toEvent(
  issue: Issue,
): { event: Collected; warnings: string[] } | null {
  const fields = parseForm(issue.body ?? "");
  const title = fields.get("Title");
  if (!title) return null;
  const warnings: string[] = [];
  const get = (label: string) => fields.get(label) ?? null;
  const pick = <T>(options: Record<string, T>, label: string): T | null =>
    options[get(label) ?? ""] ?? null;
  const date = (label: string) => {
    const value = get(label);
    if (!value || /^(unknown|tba|tbd|none|n\/a)$/i.test(value)) return null;
    const parsed = parseDate(value);
    if (!parsed) {
      warnings.push(`Issue #${issue.number}: can't read "${label}: ${value}"`);
    }
    return parsed;
  };
  const link = get("Link");
  const validLink =
    link && z.url({ protocol: /^https?$/ }).safeParse(link).success;
  if (link && !validLink) {
    warnings.push(`Issue #${issue.number}: the link is not a valid URL`);
  }
  const funded = get("Travel funded");
  return {
    warnings,
    event: {
      id: `issue-${issue.number}`,
      title,
      url: validLink ? link : issue.html_url,
      source: "submission",
      type: pick(TYPES, "Type") ?? "hackathon",
      deadline: date("Registration deadline"),
      start: date("Starts"),
      end: date("Ends"),
      mode: pick(MODES, "Format"),
      location: get("Location"),
      team_size: get("Team size"),
      audience: pick(AUDIENCES, "Who can join"),
      min_age: null,
      eligibility: null,
      fee: get("Fee"),
      prize: get("Prize"),
      travel_funded: funded ? funded === "Yes" : null,
      topics: (get("Topics") ?? "")
        .split(",")
        .map((topic) => topic.trim())
        .filter(Boolean),
      issue: issue.number,
    },
  };
}

/** The repo is public, so anyone can open an issue. */
export function isAllowed(issue: Issue, members: string[]): boolean {
  const login = issue.user?.login.toLowerCase();
  return (
    members.some((member) => member.toLowerCase() === login) ||
    ["OWNER", "MEMBER", "COLLABORATOR"].includes(issue.author_association)
  );
}

/** Fills unknown fields from the event's own page. */
async function fillFromPage(event: Collected, timezone: string) {
  const details = readEventDetails(await fetchText(event.url), timezone);
  for (const key of ["start", "end", "mode", "location"] as const) {
    if (event[key] === null)
      Object.assign(event, { [key]: details[key] ?? null });
  }
}

export async function collectSubmissions(
  config: Config,
  knownIssues: Set<number>,
  token: string | undefined,
): Promise<Submissions> {
  const result: Submissions = { events: [], withdrawn: [], warnings: [] };
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  for (let page = 1; ; page++) {
    const issues = z
      .array(issueSchema)
      .parse(
        await fetchJson(
          `https://api.github.com/repos/${config.site.repo}/issues?labels=event&state=all&per_page=100&page=${page}`,
          headers,
        ),
      );
    for (const issue of issues) {
      if (issue.pull_request || !isAllowed(issue, config.team.members))
        continue;
      if (issue.state_reason === "not_planned") {
        result.withdrawn.push(issue.number);
        continue;
      }
      const parsed = toEvent(issue);
      if (!parsed) {
        result.warnings.push(`Issue #${issue.number}: no title found`);
        continue;
      }
      // Saved events already have these details, and old warnings aren't news.
      if (!knownIssues.has(issue.number)) {
        result.warnings.push(...parsed.warnings);
        if (parsed.event.url !== issue.html_url) {
          // Many pages need a login or block bots; the submission is enough.
          await fillFromPage(parsed.event, config.location.timezone).catch(
            () => {},
          );
        }
      }
      result.events.push(parsed.event);
    }
    if (issues.length < 100) return result;
  }
}
