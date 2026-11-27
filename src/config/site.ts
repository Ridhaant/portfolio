export const REPO_SLUG = 'portfolio';
export const GITHUB_OWNER = 'Ridhaant';
export const SITE_URL = 'https://ridhaant.github.io';
export const BASE_PATH = `/${REPO_SLUG}`;

export const SITE_META = {
  author: 'Ridhaant Thackur',
  roleLine: 'I build real-time systems for market data and trading.',
  education: 'B.Tech Computer Science & Engineering — LNMIIT Jaipur',
  credential: 'JEE Mains 97.55 Percentile',
  email: 'redantthakur@gmail.com',
  githubUrl: `https://github.com/${GITHUB_OWNER}`,
  linkedinUrl: 'https://linkedin.com/in/ridhaant',
  whatsappUrl: 'https://wa.me/917021610641',
  phoneDisplay: '+91 70216 10641',
  repoUrl: `https://github.com/${GITHUB_OWNER}/${REPO_SLUG}`,
} as const;

export function withBase(path: string): string {
  const cleanBase = BASE_PATH.endsWith('/') ? BASE_PATH.slice(0, -1) : BASE_PATH;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  return `${cleanBase}${cleanPath}`;
}
