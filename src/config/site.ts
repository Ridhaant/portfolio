export const REPO_SLUG = 'portfolio';
export const GITHUB_OWNER = 'Ridhaant';
export const SITE_URL = 'https://ridhaant.github.io';
export const BASE_PATH = `/${REPO_SLUG}`;
export const PORTFOLIO_UPDATED_AT = '2026-11-30';
/** Supply a public PDF under public/resume.pdf and set '/resume.pdf' here when approved for publication. */
export const RESUME_URL: string | null = null;

export const SITE_META = {
  author: 'Ridhaant Ajoy Thackur',
  roleLine: 'Multi-process Python infrastructure, vectorized compute, and commercial full-stack systems.',
  education: 'B.Tech Computer Science & Engineering — LNMIIT (2022–2026)',
  credential: 'SWAYAM NPTEL + NVIDIA/NSM AI · JEE Mains 97.55%ile',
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

export function buildUtmUrl(url: string, content = 'cta', enabled = true): string {
  if (!enabled || !url.startsWith('http')) return url;
  try {
    const parsed = new URL(url);
    parsed.searchParams.set('utm_source', 'ridhaant_portfolio');
    parsed.searchParams.set('utm_medium', 'referral');
    parsed.searchParams.set('utm_campaign', 'system_trace_showcase');
    parsed.searchParams.set('utm_content', content);
    return parsed.toString();
  } catch {
    return url;
  }
}
