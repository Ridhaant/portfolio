export interface TourStep {
  label: string;
  title: string;
  description: string;
  details: string[];
  shot?: number;
  layer?: 'price' | 'sweep' | 'news' | 'access' | 'qr' | 'record' | 'dashboard' | 'invoice';
  projectSlug?: string;
  links?: { label: string; href: string }[];
}

export interface ProjectTour {
  id: string;
  model: 'algo' | 'gem' | 'crm' | 'pos' | 'khet' | 'blueprint';
  name: string;
  field: string;
  poster: string;
  dashboard?: string;
  projectSlug?: string;
  steps: TourStep[];
}

export const projectTours: ProjectTour[] = [
  {
    id: 'algostack', model: 'algo', name: 'AlgoStack', field: 'Market systems',
    poster: '/assets/relay-poster.webp', dashboard: '/images/algostack-tour-desk.webp',
    steps: [
      {
        label: 'Boot', title: 'A system comes online.', shot: 0,
        description: 'I’m Ridhaant Thackur. I built AlgoStack to supervise market feeds, strategy research, and the services an operator relies on.',
        details: ['autohealer.py starts worker processes in dependency order.', 'A monitor checks whether a worker is still running. A restart policy limits repeated retries.'],
      },
      {
        label: 'Price', title: 'A tick changes the picture.', shot: .25, layer: 'price',
        description: 'Follow a sample tick as it crosses Buy Above. AlgoStack detects the crossing and routes the alert to Telegram in the replay.',
        details: ['Buy Above, Sell Below, and First Target each have a separate level on the chart.', 'Keep scrolling to reach the first target, or replay the crossing from the chart.'],
      },
      {
        label: 'Route', title: 'One format for every feed.', shot: .5, projectSlug: 'nexus-price-bus',
        description: 'Nexus Price Bus brings different market feeds into one event format and filters unchanged prices before publishing updates to interested workers.',
        details: ['ZeroMQ topics let consumers subscribe to the stream they need.', 'A local latest-state file provides a separate read path.'],
        links: [{ label: 'Read the Nexus case study', href: '/projects/nexus-price-bus/' }],
      },
      {
        label: 'Recover', title: 'Keep the last valid quote.', shot: .75,
        description: 'When the primary route goes quiet, a reader can open the last complete snapshot. The secondary path lights up as the stream drops in this replay.',
        details: ['The writer creates a temporary JSON file, then atomically replaces the previous snapshot.', 'The timestamp exposes stale data. A snapshot preserves latest state, while a tick-by-tick history needs separate storage.'],
      },
      {
        label: 'Sweep', title: 'Test the grid in parallel.', shot: .53, layer: 'sweep', projectSlug: 'vectorsweep',
        description: 'VectorSweep evaluates many strategy configurations against a price series. Each column in the illustration stands for a sample configuration.',
        details: ['Array operations update candidate state across thresholds.', 'Backend options include NumPy, Numba, and CuPy. CUDA needs compatible hardware and software.'],
        links: [{ label: 'Read the VectorSweep case study', href: '/projects/vectorsweep/' }],
      },
      {
        label: 'News', title: 'Give the tick context.', shot: .6, layer: 'news', projectSlug: 'sentitrade',
        description: 'SentiTrade turns published market headlines into structured context for the operator desk.',
        details: ['Poll RSS feeds, deduplicate article URLs, then score the headline with VADER and an Indian-market lexicon.', 'Tag likely sectors and send the results downstream as structured events.'],
        links: [{ label: 'Read the SentiTrade case study', href: '/projects/sentitrade/' }],
      },
      {
        label: 'Access', title: 'Know who can act.', shot: .84, layer: 'access', projectSlug: 'sentinelvault',
        description: 'SentinelVault covers identity and audit controls around a self-hosted system.',
        details: ['Role permissions and tenant boundaries scope what users can access.', 'TOTP and hashed recovery codes support sign-in. A hash-linked audit log lets an operator check its integrity.'],
        links: [{ label: 'Read the SentinelVault case study', href: '/projects/sentinelvault/' }],
      },
      {
        label: 'Desk', title: 'Put the signal on screen.', shot: 1, layer: 'dashboard',
        description: 'The operator desk brings market feed health, scanner output, and paper-trading positions into one view.',
        details: ['The still shows the actual AlgoStack interface. The movement above uses a sample tick sequence.', 'The case study includes the recorded walkthrough and links to the implementation.'],
        links: [{ label: 'Watch AlgoStack in action', href: '/projects/algostack/#demo-video' }, { label: 'Try the failover lab', href: '/lab/#simulation' }],
      },
    ],
  },
  {
    id: 'gemworld', model: 'gem', name: 'GemWorld', field: 'GemVault inventory workflow', projectSlug: 'gem-vault',
    poster: '/assets/tour-gem-poster.webp', dashboard: '/images/gemworld-tour-inventory.webp',
    steps: [
      {
        label: 'Stone', title: 'Start with a stone.',
        description: 'A diamond appears in the dark. Its facets catch the light before the camera travels in closer.',
        details: ['GemWorld is the visual tour of my GemVault project. The model introduces the workflow, and the later screens use a fictional inventory packet.'],
      },
      {
        label: 'Fold', title: 'Fold the paper around the stone.',
        description: 'The same diamond moves down into an open paper packet. The folds close around it as you scroll.',
        details: ['The folded packet keeps the loose stone enclosed before a label is applied.'],
      },
      {
        label: 'Label', title: 'Give the packet an identity.', layer: 'qr',
        description: 'The next step is physical inventory. A packet goes into a storage box and receives a QR label tied to its unique record.',
        details: ['The illustrated label encodes a real sample URL. Opening it shows the same fictional packet details as the next scene.'],
        links: [{ label: 'Open the sample QR destination', href: '/sample-packet/' }],
      },
      {
        label: 'Scan', title: 'Scan the label. Open the record.', layer: 'record',
        description: 'The scan resolves the packet identity and the operator can see where it is stored, what it contains, and how much it weighs.',
        details: ['Packet DEMO-EM-001 · 2 emeralds · 4.750 ct · Demo Box.', 'Integer millicarats preserve small weight changes when inventory is split.'],
      },
      {
        label: 'Vault', title: 'From one packet to the vault.', layer: 'dashboard',
        description: 'GemVault groups many packets by box and supports inventory search, valuation, sales, and printed QR labels.',
        details: ['The local service uses FastAPI and SQLite. The browser demo can fall back to device-local IndexedDB.', 'The pictured packet was created in a clean demo with fictional values.'],
        links: [{ label: 'Read the GemVault case study', href: '/projects/gem-vault/' }, { label: 'Watch the recorded demo', href: '/projects/gem-vault/#demo-video' }],
      },
    ],
  },
  {
    id: 'electronics-crm', model: 'crm', name: 'Soneja Electronics CRM', field: 'Dealer distribution',
    poster: '/assets/tour-crm-poster.webp', dashboard: '/images/electronics-crm-dashboard.webp',
    steps: [
      {
        label: 'Off', title: 'Before the screen lights up.',
        description: 'The TV is the product on the shelf. The software behind it follows stock, dealer sales, invoices, and payments.',
        details: ['I built the distribution workflow for Soneja Electronics. The 3D TV takes you into the system.'],
      },
      {
        label: 'Power', title: 'Turn on the stock view.',
        description: 'Every set has a model and SKU. Opening stock, purchases, and fulfilled orders determine what is available.',
        details: ['Model-level inventory helps flag products that need attention before the next dealer order.'],
      },
      {
        label: 'Pixels', title: 'Look closer at the workflow.',
        description: 'The camera passes through the display’s red, green, and blue elements. Inside, an order ties the product, dealer, and invoice together.',
        details: ['Stock, billing, and dealer balances are related. A change to one has a visible effect on the others.'],
      },
      {
        label: 'Desk', title: 'A single distribution workspace.', layer: 'dashboard',
        description: 'The dashboard brings stock, dealer accounts, invoices, and payment status together.',
        details: ['The browser demo uses sample business records. The full application includes backend storage and an authenticated setup.'],
      },
      {
        label: 'Ledger', title: 'Follow an invoice to settlement.', layer: 'invoice',
        description: 'Payments can arrive in installments. The ledger records each installment and recomputes the invoice balance and aging.',
        details: ['Billing includes GST calculations and print-ready invoices.', 'Reports cover sales, purchases, and input tax credit.'],
        links: [{ label: 'Explore the CRM case study', href: '/projects/electronics-crm/' }, { label: 'Watch the walkthrough', href: '/projects/electronics-crm/#demo-video' }],
      },
    ],
  },
  {
    id: 'darbar-pos', model: 'pos', name: 'Om’s Dehlii Darbar POS', field: 'Counter billing', projectSlug: 'om-dehlii-darbar-pos',
    poster: '/assets/tour-retail-pos-poster.webp', dashboard: '/images/billing-pos-active.webp',
    steps: [
      {
        label: 'Counter', title: 'A busy sweets counter.',
        description: 'The cashier finds a sweet or a box in a bilingual catalog and adds it to the sale.',
        details: ['English and Devanagari search let the cashier use either name.'],
      },
      {
        label: 'Weigh', title: 'Price what’s on the scale.',
        description: 'The POS combines per-box prices with weight-based prices. The bill keeps packaging and discounts visible.',
        details: ['Sample order · Modak box ₹500 + 500 g of sweets at ₹800/kg (₹400) + packaging ₹50 = ₹950.'],
      },
      {
        label: 'Print', title: 'Send the order to paper.',
        description: 'The cart is converted into an itemized receipt that fits an 80 mm thermal print layout.',
        details: ['The receipt includes line items, weights, quantities, charges, and the total.'],
      },
      {
        label: 'Share', title: 'Hand over the bill.', layer: 'dashboard',
        description: 'The cashier can print the receipt or open a prefilled WhatsApp bill from the counter.',
        details: ['The POS runs in the browser. Centralized invoice history and multi-register sync would require a backend.'],
        links: [{ label: 'Explore the POS case study', href: '/projects/om-dehlii-darbar-pos/' }, { label: 'Watch the counter demo', href: '/projects/om-dehlii-darbar-pos/#demo-video' }],
      },
    ],
  },
  {
    id: 'khetsetu', model: 'khet', name: 'KhetSetu', field: 'Produce sourcing',
    poster: '/assets/tour-retail-khet-poster.webp', dashboard: '/images/khetsetu-catalogue.webp',
    steps: [
      { label: 'Browse', title: 'Start at the produce market.', description: 'A wholesale buyer browses crops by variety and origin in English or Hindi.', details: ['The catalogue displays product, grade, and location information.'] },
      { label: 'Choose', title: 'Choose a crop and quantity.', description: 'A crop selection prefills a sourcing request so the buyer can specify needs without retyping product details.', details: ['Price, freight, and packaging can be kept as separate quote components.'] },
      { label: 'Request', title: 'Submit a sourcing request.', description: 'The assisted flow collects the buyer’s requirements and hands them to the next stage of the sourcing process.', details: ['The public pilot keeps sample requests in the browser. The full project includes a separate server-backed path.'] },
      { label: 'Receipt', title: 'Get a request reference.', layer: 'dashboard', description: 'The local pilot issues a reference the buyer can use to identify the request.', details: ['The receipt confirms an enquiry. Ordering, payment, and fulfillment are separate workflows.'], links: [{ label: 'Read the KhetSetu case study', href: '/projects/khetsetu/' }, { label: 'Watch the recorded demo', href: '/projects/khetsetu/#demo-video' }] },
    ],
  },
  {
    id: 'job-automator', model: 'blueprint', name: 'Job-Automator', field: 'Architecture blueprint',
    poster: '/assets/tour-retail-blueprint-poster.webp',
    steps: [
      { label: 'Queue', title: 'Design the queue first.', description: 'This public architecture blueprint maps how structured tasks would enter a worker queue.', details: ['The public repository contains the documentation and diagrams.'] },
      { label: 'Route', title: 'Split the work into routes.', description: 'Follow the branching diagram from the queue to matching, provider selection, deduplication, and a review step.', details: ['The blueprint shows how a fallback path can take over and where a duplicate would be held.'] },
      { label: 'Scope', title: 'Review the blueprint.', description: 'The case study documents the proposed architecture and the files a reviewer can inspect.', details: ['The public repository provides an architecture specification. Executable source is outside the published scope.'], links: [{ label: 'Read the architecture case study', href: '/projects/job-automator/' }] },
    ],
  },
];
