import { readFile, writeFile, mkdir } from "node:fs/promises";

const root = new URL("./", import.meta.url);
const { username } = JSON.parse(await readFile(new URL("config.json", root), "utf8"));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("GITHUB_TOKEN is not set, skipping fetch.");
  process.exit(0);
}

const query = `query($login: String!, $after: String) {
  user(login: $login) {
    followers { totalCount }
    issues { totalCount }
    pullRequests { totalCount }
    contributionsCollection {
      totalCommitContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount } }
      }
    }
    repositories(first: 100, after: $after, ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes { stargazerCount languages(first: 30) { edges { size node { name } } } }
    }
  }
}`;

async function request(after) {
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "User-Agent": username },
    body: JSON.stringify({ query, variables: { login: username, after } })
  });
  const body = await res.json();
  if (!res.ok || body.errors) throw new Error(JSON.stringify(body.errors ?? body));
  return body.data.user;
}

let user = await request(null);
const first = user;
let stars = 0;
const languages = {};
for (;;) {
  for (const repo of user.repositories.nodes) {
    stars += repo.stargazerCount;
    for (const { size, node } of repo.languages.edges) languages[node.name] = (languages[node.name] ?? 0) + size;
  }
  if (!user.repositories.pageInfo.hasNextPage) break;
  user = await request(user.repositories.pageInfo.endCursor);
}

const collection = first.contributionsCollection;
const data = {
  commits: collection.totalCommitContributions,
  prs: first.pullRequests.totalCount,
  issues: first.issues.totalCount,
  stars,
  repos: first.repositories.totalCount,
  followers: first.followers.totalCount,
  total: collection.contributionCalendar.totalContributions,
  weeks: collection.contributionCalendar.weeks.map((w) => w.contributionDays.map((d) => [d.date, d.contributionCount])),
  languages
};

await mkdir(new URL("data/", root), { recursive: true });
await writeFile(new URL("data/github.json", root), JSON.stringify(data));
console.log("Saved profile/data/github.json");
