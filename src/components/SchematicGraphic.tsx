export type DiagramKind =
  | 'algostack'
  | 'nexus-data-path'
  | 'vectorsweep-grid'
  | 'sentitrade-pipeline'
  | 'sentinelvault-matrix'
  | 'job-automator-blueprint';

export function SchematicGraphic({ type, alt }: { type: DiagramKind; alt: string }) {
  const uid = `diag-${type}`;

  if (type === 'nexus-data-path') {
    return (
      <svg
        viewBox="0 0 640 380"
        width="640"
        height="380"
        role="img"
        aria-labelledby={`${uid}-t ${uid}-d`}
        className="schematic-svg"
      >
        <title id={`${uid}-t`}>Nexus Price Bus Data Path Architecture</title>
        <desc id={`${uid}-d`}>{alt}</desc>
        <rect width="640" height="380" rx="10" fill="#0D141D" stroke="#223142" strokeWidth="1.5" />
        <rect x="24" y="42" width="150" height="68" rx="8" fill="#101822" stroke="#31465E" />
        <text x="99" y="70" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">NSE Equities</text>
        <text x="99" y="90" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">yfinance / NSE 1s</text>

        <rect x="24" y="138" width="150" height="68" rx="8" fill="#101822" stroke="#31465E" />
        <text x="99" y="166" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">Binance Crypto</text>
        <text x="99" y="186" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">WSS + CoinGecko</text>

        <rect x="24" y="234" width="150" height="68" rx="8" fill="#101822" stroke="#31465E" />
        <text x="99" y="262" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">Custom Feeds</text>
        <text x="99" y="282" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">callable -&gt; IST dict</text>

        <path d="M 174 76 L 222 172 M 174 172 L 222 172 M 174 268 L 222 172" stroke="#31465E" strokeWidth="2" fill="none" />
        <rect x="222" y="116" width="136" height="112" rx="8" fill="#15202D" stroke="#68F0C4" strokeWidth="1.5" />
        <text x="290" y="152" textAnchor="middle" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">DELTA FILTER</text>
        <text x="290" y="176" textAnchor="middle" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">|px - prev| &gt; 1e-9</text>
        <text x="290" y="200" textAnchor="middle" fill="#B8C7D6" fontFamily="Geist, sans-serif" fontSize="11">Drops unchanged ticks</text>

        <path d="M 358 148 L 418 96" stroke="#68F0C4" strokeWidth="2.5" fill="none" />
        <rect x="418" y="42" width="198" height="106" rx="8" fill="#101822" stroke="#68F0C4" strokeWidth="1.5" />
        <text x="517" y="70" textAnchor="middle" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">PRIMARY: ZMQ PUB</text>
        <text x="517" y="94" textAnchor="middle" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">tcp://127.0.0.1:28081</text>
        <text x="517" y="116" textAnchor="middle" fill="#B8C7D6" fontFamily="Geist, sans-serif" fontSize="11">Topics: equity | crypto | all</text>
        <text x="517" y="134" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">SNDHWM=2 · LINGER=0</text>

        <path d="M 358 198 L 418 256" stroke="#F5A623" strokeWidth="2" strokeDasharray="6 4" fill="none" />
        <rect x="418" y="198" width="198" height="114" rx="8" fill="#101822" stroke="#F5A623" strokeWidth="1.5" />
        <text x="517" y="226" textAnchor="middle" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">FALLBACK: ATOMIC JSON</text>
        <text x="517" y="250" textAnchor="middle" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">_AtomicJsonWriter</text>
        <text x="517" y="272" textAnchor="middle" fill="#B8C7D6" fontFamily="Geist, sans-serif" fontSize="11">.tmp write -&gt; os.replace()</text>
        <text x="517" y="294" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">Zero torn reads on fallback</text>
        <text x="320" y="352" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">nexus_price_bus.py // Dual-transport pub/sub with crash-safe state snapshots</text>
      </svg>
    );
  }

  if (type === 'vectorsweep-grid') {
    return (
      <svg
        viewBox="0 0 640 380"
        width="640"
        height="380"
        role="img"
        aria-labelledby={`${uid}-t ${uid}-d`}
        className="schematic-svg"
      >
        <title id={`${uid}-t`}>VectorSweep Strategy Parameter Grid and Boolean Masks</title>
        <desc id={`${uid}-d`}>{alt}</desc>
        <rect width="640" height="380" rx="10" fill="#0D141D" stroke="#223142" strokeWidth="1.5" />

        <text x="32" y="42" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">1. DECIMAL-28 PARAMETER GRID</text>
        <rect x="32" y="56" width="166" height="252" rx="8" fill="#101822" stroke="#31465E" />
        <text x="48" y="82" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">x[0]     = 0.008000</text>
        <text x="48" y="108" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">x[1]     = 0.008001</text>
        <text x="48" y="134" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="11">x[i]     = prev + d</text>
        <line x1="46" y1="150" x2="184" y2="150" stroke="#223142" />
        <text x="48" y="176" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11">buy[N]   = pc + x</text>
        <text x="48" y="200" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11">sell[N]  = pc - x</text>
        <text x="48" y="224" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="11">sl[N]    = anchor +- x</text>
        <text x="48" y="248" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="11">t1..5[N] = ladder</text>
        <text x="48" y="284" fill="#93A7BC" fontFamily="Geist, sans-serif" fontSize="11">Zero float64 step drift</text>

        <path d="M 198 182 L 236 182" stroke="#68F0C4" strokeWidth="2" />
        <text x="236" y="42" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">2. BROADCAST &amp; MASK MATRIX</text>
        <rect x="236" y="56" width="212" height="252" rx="8" fill="#101822" stroke="#68F0C4" strokeWidth="1.5" />

        <rect x="256" y="76" width="38" height="28" rx="4" fill="#15202D" stroke="#31465E" />
        <rect x="300" y="76" width="38" height="28" rx="4" fill="rgba(104,240,196,0.22)" stroke="#68F0C4" />
        <rect x="344" y="76" width="38" height="28" rx="4" fill="rgba(104,240,196,0.22)" stroke="#68F0C4" />
        <rect x="388" y="76" width="38" height="28" rx="4" fill="#15202D" stroke="#31465E" />

        <rect x="256" y="112" width="38" height="28" rx="4" fill="rgba(104,240,196,0.22)" stroke="#68F0C4" />
        <rect x="300" y="112" width="38" height="28" rx="4" fill="rgba(245,166,35,0.22)" stroke="#F5A623" />
        <rect x="344" y="112" width="38" height="28" rx="4" fill="#15202D" stroke="#31465E" />
        <rect x="388" y="112" width="38" height="28" rx="4" fill="rgba(104,240,196,0.22)" stroke="#68F0C4" />

        <text x="342" y="168" textAnchor="middle" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">can_enter &amp; (px &gt;= buy_above)</text>
        <text x="342" y="192" textAnchor="middle" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="11">np.where(any_exit, net, 0)</text>
        <text x="342" y="222" textAnchor="middle" fill="#93A7BC" fontFamily="Geist, sans-serif" fontSize="11.5">Contiguous Structure-of-Arrays</text>
        <text x="342" y="244" textAnchor="middle" fill="#93A7BC" fontFamily="Geist, sans-serif" fontSize="11.5">~11 MB float32/bool (38x32K)</text>
        <text x="342" y="284" textAnchor="middle" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">No Python object inner loop</text>

        <path d="M 448 182 L 480 182" stroke="#68F0C4" strokeWidth="2" />
        <text x="480" y="42" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">3. AUTO TIERS</text>
        <rect x="480" y="56" width="136" height="74" rx="8" fill="#15202D" stroke="#68F0C4" />
        <text x="548" y="84" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">CuPy CUDA</text>
        <text x="548" y="106" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10">GPU VRAM path</text>

        <rect x="480" y="145" width="136" height="74" rx="8" fill="#15202D" stroke="#68F0C4" />
        <text x="548" y="173" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">Numba @njit</text>
        <text x="548" y="195" textAnchor="middle" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="10">Parallel LLVM JIT</text>

        <rect x="480" y="234" width="136" height="74" rx="8" fill="#101822" stroke="#F5A623" />
        <text x="548" y="262" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">NumPy SoA</text>
        <text x="548" y="284" textAnchor="middle" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="10">47.48M evals/s peak</text>
        <text x="320" y="352" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">vectorsweep.py // Parallel LLVM &amp; CUDA array kernels with NumPy fallback</text>
      </svg>
    );
  }

  if (type === 'sentitrade-pipeline') {
    return (
      <svg
        viewBox="0 0 640 380"
        width="640"
        height="380"
        role="img"
        aria-labelledby={`${uid}-t ${uid}-d`}
        className="schematic-svg"
      >
        <title id={`${uid}-t`}>SentiTrade Annotated Headline Document Pipeline</title>
        <desc id={`${uid}-d`}>{alt}</desc>
        <rect width="640" height="380" rx="10" fill="#0D141D" stroke="#223142" strokeWidth="1.5" />

        <text x="32" y="42" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">ANNOTATED HEADLINE CLASSIFICATION TRACE</text>
        <rect x="32" y="58" width="576" height="72" rx="8" fill="#101822" stroke="#31465E" />
        <text x="48" y="84" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">RSS INGEST (ET Markets / Moneycontrol) -&gt; _article_id() = sha256(url)[:16]</text>
        <text x="48" y="109" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13.5" fontWeight="600">"RBI announces rate cut, strong guidance for Banking &amp; FII inflows"</text>

        <line x1="120" y1="130" x2="120" y2="164" stroke="#68F0C4" strokeWidth="2" />
        <line x1="320" y1="130" x2="320" y2="164" stroke="#68F0C4" strokeWidth="2" />
        <line x1="520" y1="130" x2="520" y2="164" stroke="#68F0C4" strokeWidth="2" />

        <rect x="32" y="164" width="176" height="102" rx="8" fill="#15202D" stroke="#31465E" />
        <text x="120" y="190" textAnchor="middle" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">1. FIFO DEDUP</text>
        <text x="120" y="214" textAnchor="middle" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">_DedupeCache</text>
        <text x="120" y="236" textAnchor="middle" fill="#B8C7D6" fontFamily="Geist, sans-serif" fontSize="11">Bounded 10K set+deque</text>
        <text x="120" y="254" textAnchor="middle" fill="#93A7BC" fontFamily="Geist, sans-serif" fontSize="10.5">Evicts oldest O(1)</text>

        <rect x="232" y="164" width="176" height="102" rx="8" fill="#15202D" stroke="#68F0C4" strokeWidth="1.5" />
        <text x="320" y="190" textAnchor="middle" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">2. SCORE ENGINE</text>
        <text x="320" y="214" textAnchor="middle" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">VADER + NSE Boost</text>
        <text x="320" y="236" textAnchor="middle" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">+-0.05/hit (cap 0.5)</text>
        <text x="320" y="254" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">x1.2 impact -&gt; [-1,1]</text>

        <rect x="432" y="164" width="176" height="102" rx="8" fill="#15202D" stroke="#31465E" />
        <text x="520" y="190" textAnchor="middle" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">3. SECTOR &amp; BUS</text>
        <text x="520" y="214" textAnchor="middle" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11">["Banking"]</text>
        <text x="520" y="236" textAnchor="middle" fill="#B8C7D6" fontFamily="Geist, sans-serif" fontSize="11">ZMQ PUSH :28090</text>
        <text x="520" y="254" textAnchor="middle" fill="#93A7BC" fontFamily="Geist, sans-serif" fontSize="10.5">+ /intel/ Dash UI</text>

        <rect x="32" y="286" width="576" height="44" rx="6" fill="#080D13" stroke="#223142" />
        <text x="46" y="313" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="10">
          Signal {'{'} label: "BULLISH", sector: ["Banking"], impact: "HIGH" {'}'}
        </text>
        <text x="320" y="358" textAnchor="middle" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">sentiment_analyzer.py &amp; sentitrade.py // 16/17 pytest pass (1 keyword rule fail)</text>
      </svg>
    );
  }

  if (type === 'job-automator-blueprint') {
    return (
      <svg
        viewBox="0 0 640 380"
        width="640"
        height="380"
        role="img"
        aria-labelledby={`${uid}-t ${uid}-d`}
        className="schematic-svg"
      >
        <title id={`${uid}-t`}>Job-Automator Intended Architecture Blueprint</title>
        <desc id={`${uid}-d`}>{alt}</desc>
        <rect width="640" height="380" rx="10" fill="#0D141D" stroke="#F5A623" strokeWidth="1.5" strokeDasharray="6 4" />
        <text x="28" y="38" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">
          BLUEPRINT ONLY // README + SVG SPECS (0 RUNNABLE SOURCE FILES COMMITTED)
        </text>

        <rect x="28" y="64" width="176" height="120" rx="8" fill="#101822" stroke="#31465E" />
        <text x="116" y="96" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">LLM Key Pool</text>
        <text x="116" y="122" textAnchor="middle" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">OpenAI / Claude / Groq</text>
        <text x="116" y="146" textAnchor="middle" fill="#93A7BC" fontFamily="Geist, sans-serif" fontSize="11">Cooldown failover spec</text>

        <path d="M 204 124 L 232 124" stroke="#F5A623" strokeWidth="2" strokeDasharray="4 4" />

        <rect x="232" y="64" width="176" height="120" rx="8" fill="#101822" stroke="#31465E" />
        <text x="320" y="96" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">ATS Semantic Match</text>
        <text x="320" y="122" textAnchor="middle" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">Role-fit scoring spec</text>
        <text x="320" y="146" textAnchor="middle" fill="#93A7BC" fontFamily="Geist, sans-serif" fontSize="11">SQLite3 hash dedup</text>

        <path d="M 408 124 L 436 124" stroke="#F5A623" strokeWidth="2" strokeDasharray="4 4" />

        <rect x="436" y="64" width="176" height="120" rx="8" fill="#101822" stroke="#31465E" />
        <text x="524" y="96" textAnchor="middle" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="13" fontWeight="600">Playwright Async</text>
        <text x="524" y="122" textAnchor="middle" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">Persistent sessions</text>
        <text x="524" y="146" textAnchor="middle" fill="#93A7BC" fontFamily="Geist, sans-serif" fontSize="11">Paced action queue</text>

        <rect x="28" y="216" width="584" height="106" rx="8" fill="#15202D" stroke="#F5A623" />
        <text x="48" y="246" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="11.5" fontWeight="600">
          HONEST REPO VERIFICATION STATUS (commit b7b307f)
        </text>
        <text x="48" y="272" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="12">
          Files present: README.md, .gitignore, docs/assets/job-automator-3d-hero.svg, agent-orchestration-3d.svg
        </text>
        <text x="48" y="296" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="11">
          Executable Python/Playwright implementation files: 0 committed (blueprint only)
        </text>
        <text x="320" y="356" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">Ridhaant/Job-Automator // Disclosed honestly as unimplemented architecture spec</text>
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 640 380"
      width="640"
      height="380"
      role="img"
      aria-labelledby={`${uid}-t ${uid}-d`}
      className="schematic-svg"
    >
      <title id={`${uid}-t`}>SentinelVault Multi-Tenant RBAC and Audit Matrix</title>
      <desc id={`${uid}-d`}>{alt}</desc>
      <rect width="640" height="380" rx="10" fill="#0D141D" stroke="#223142" strokeWidth="1.5" />
      <text x="28" y="38" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">RBAC, TENANT ISOLATION &amp; CRYPTOGRAPHIC CONTROLS</text>

      <rect x="28" y="54" width="584" height="38" rx="6" fill="#15202D" stroke="#31465E" />
      <text x="42" y="78" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5" fontWeight="600">ROLE</text>
      <text x="164" y="78" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">MFA GUARD</text>
      <text x="282" y="78" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">TENANT DIR</text>
      <text x="404" y="78" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">AES-256-GCM</text>
      <text x="518" y="78" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">AUDIT CHAIN</text>

      <rect x="28" y="102" width="584" height="54" rx="6" fill="#101822" stroke="#68F0C4" strokeOpacity="0.6" />
      <text x="42" y="134" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="11.5" fontWeight="600">admin</text>
      <text x="164" y="134" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="11.5">TOTP + Backup</text>
      <text x="282" y="134" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">org_id Root</text>
      <text x="404" y="134" fill="#68F0C4" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">Manage AAD</text>
      <text x="518" y="134" fill="#68F0C4" fontFamily="Geist, sans-serif" fontSize="11.5">Verify Log</text>

      <rect x="28" y="166" width="584" height="54" rx="6" fill="#101822" stroke="#223142" />
      <text x="42" y="198" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="11.5" fontWeight="600">analyst</text>
      <text x="164" y="198" fill="#EAF0F6" fontFamily="Geist, sans-serif" fontSize="11.5">TOTP + CSRF</text>
      <text x="282" y="198" fill="#EAF0F6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">Scoped org</text>
      <text x="404" y="198" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">Scoped Read</text>
      <text x="518" y="198" fill="#B8C7D6" fontFamily="Geist, sans-serif" fontSize="11.5">Append Event</text>

      <rect x="28" y="230" width="584" height="54" rx="6" fill="#101822" stroke="#223142" />
      <text x="42" y="262" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="11" fontWeight="600">client_ro</text>
      <text x="164" y="262" fill="#B8C7D6" fontFamily="Geist, sans-serif" fontSize="11.5">Session Gate</text>
      <text x="282" y="262" fill="#B8C7D6" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">Read-Only</text>
      <text x="404" y="262" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">Denied</text>
      <text x="518" y="262" fill="#B8C7D6" fontFamily="Geist, sans-serif" fontSize="11.5">Auth Logged</text>

      <rect x="28" y="296" width="584" height="42" rx="6" fill="#15202D" stroke="#F5A623" strokeOpacity="0.5" />
      <text x="42" y="321" fill="#FBBF24" fontFamily="IBM Plex Mono, monospace" fontSize="10">
        AUDIT: SHA-256 JSONL hash chain (19/19 core pass) · Shamir GF(257) boundary noted
      </text>
      <text x="320" y="362" textAnchor="middle" fill="#93A7BC" fontFamily="IBM Plex Mono, monospace" fontSize="10.5">enterprise_auth.py &amp; sentinel_vault.py // Multi-tenant isolation at the access boundary</text>
    </svg>
  );
}
