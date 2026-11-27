export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  codeRef: string;
  projectSlug: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'faq-zmq-vs-broker',
    question: 'Why use ZeroMQ PUB/SUB with atomic JSON fallback instead of Redis or Kafka?',
    answer:
      'AlgoStack runs single-host multi-process engines on developer and trading workstations where external daemon dependencies increase startup failure risk. ZeroMQ PUB/SUB delivers loopback ticks in memory with zero broker hop, while _AtomicJsonWriter uses temp-file write + os.replace() so isolated or restarting consumers still read crash-safe snapshots without installing Redis.',
    codeRef: 'nexus_price_bus.py#L85-L100',
    projectSlug: 'nexus-price-bus',
  },
  {
    id: 'faq-decimal-precision',
    question: 'Why construct VectorSweep X intervals using Python Decimal-28 before NumPy/Numba casting?',
    answer:
      'Accumulating float64 step sizes across 10,000+ grid points introduces compounding representation drift (e.g. 0.008100000000000001), producing inconsistent threshold comparisons between sweeps and live execution engines. Generating clean grid intervals in Decimal precision 28 guarantees exact boundary alignment before casting contiguous arrays into NumPy, Numba @njit, or CuPy CUDA.',
    codeRef: 'vectorsweep.py#L52-L100',
    projectSlug: 'vectorsweep',
  },
  {
    id: 'faq-algostack-live-scope',
    question: 'What parts of AlgoStack run live vs. offline/simulated in this portfolio?',
    answer:
      'The NSE Equity Trading dashboard capture reflects a live local session of unified_dash_v3.py monitoring 38 stocks with scanner telemetry and paper positions. No live brokerage credentials, real-money order routing, or unaudited live trading P&L are claimed; standalone interactive simulations here use deterministic synthetic fixtures.',
    codeRef: 'unified_dash_v3.py',
    projectSlug: 'algostack',
  },
  {
    id: 'faq-postgres-locks',
    question: 'How does KhetSetu prevent inventory race conditions during concurrent checkout allocations?',
    answer:
      'Inside SERIALIZABLE PostgreSQL transactions, multi-row stock reservations sort SKU/lot IDs lexicographically prior to issuing FOR UPDATE row locks. Ordering lock acquisition eliminates circular AB-BA deadlocks across concurrent workers, verified alongside raw-byte timingSafeEqual HMAC webhook verification.',
    codeRef: 'postgres-repository.ts#L16-L73',
    projectSlug: 'khetsetu',
  },
  {
    id: 'faq-sentinelvault-security',
    question: 'What cryptographic and authentication boundaries are implemented in SentinelVault?',
    answer:
      'SentinelVault implements Argon2id/PBKDF2 password hashing, RFC 6238 TOTP 2FA with backup codes, HMAC-SHA256 / RSA-SHA256 JWT tokens, AES-256-GCM AEAD encryption with 96-bit nonces, Shamir Secret Sharing over finite fields, multi-tenant org_id isolation, and append-only SHA-256 hash-linked JSONL audit logs.',
    codeRef: 'enterprise_auth.py#L109-L242',
    projectSlug: 'sentinelvault',
  },
  {
    id: 'faq-privacy-utm',
    question: 'Does this portfolio use third-party analytics cookies or external trackers?',
    answer:
      'No external analytics scripts or ad trackers are loaded. Browser storage (localStorage) is strictly used on your device to remember Dark/Light theme polarity, Reduced Motion preference, and whether optional outbound referral ?utm_ tags are attached when you click GitHub links.',
    codeRef: 'src/config/site.ts',
    projectSlug: 'algostack',
  },
];
