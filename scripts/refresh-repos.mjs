#!/usr/bin/env node
/**
 * Refreshes the public repository inventory snapshot from GitHub REST API
 * `/users/Ridhaant/repos?type=owner&per_page=100` (following pagination).
 * Usage: node scripts/refresh-repos.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const OWNER = 'Ridhaant';
const OUT_FILE = path.resolve('src/data/github-inventory.json');

async function fetchAllOwnedRepos() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'ridhaant-portfolio-audit',
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  let page = 1;
  const all = [];
  while (true) {
    const url = `https://api.github.com/users/${OWNER}/repos?type=owner&per_page=100&page=${page}`;
    const res = await fetch(url, { headers });
    if (!res.ok) {
      throw new Error(`GitHub API HTTP ${res.status} for ${url}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || batch.length === 0) break;
    all.push(...batch);
    if (batch.length < 100) break;
    page += 1;
  }

  const enriched = [];
  for (const repo of all) {
    let headSha = '';
    try {
      const cRes = await fetch(
        `https://api.github.com/repos/${OWNER}/${repo.name}/commits/${repo.default_branch}`,
        { headers },
      );
      if (cRes.ok) {
        const cJson = await cRes.json();
        headSha = cJson.sha || '';
      }
    } catch {
      headSha = '';
    }
    enriched.push({
      name: repo.name,
      html_url: repo.html_url,
      description: repo.description || '',
      homepage: repo.homepage || '',
      language: repo.language || null,
      fork: Boolean(repo.fork),
      archived: Boolean(repo.archived),
      default_branch: repo.default_branch || 'main',
      head_sha: headSha,
      license: repo.license?.spdx_id || null,
      pushed_at: repo.pushed_at || null,
      stargazers_count: repo.stargazers_count || 0,
    });
  }

  return {
    audited_at: new Date().toISOString(),
    owner: OWNER,
    total_owned_public_repos: enriched.length,
    repositories: enriched.sort((a, b) => a.name.localeCompare(b.name)),
  };
}

const snapshot = await fetchAllOwnedRepos();
await fs.mkdir(path.dirname(OUT_FILE), { recursive: true });
await fs.writeFile(OUT_FILE, JSON.stringify(snapshot, null, 2) + '\n', 'utf8');
console.log(`Updated ${OUT_FILE} (${snapshot.total_owned_public_repos} repos).`);
