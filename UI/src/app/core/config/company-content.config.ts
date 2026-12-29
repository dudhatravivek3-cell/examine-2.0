export interface CompanyPillar {
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
}

export interface VisitorJourney {
  readonly id: string;
  readonly badge: string;
  readonly title: string;
  readonly description: string;
  readonly points: readonly string[];
  readonly ctaLabel: string;
  readonly ctaRoute: string;
  readonly secondaryLabel: string;
  readonly secondaryRoute: string;
}

export interface CompanyPageSection {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly items: readonly string[];
}

export interface KnowledgeArticle {
  readonly id: string;
  readonly category: string;
  readonly title: string;
  readonly summary: string;
  readonly ctaLabel: string;
  readonly ctaRoute: string;
}

export interface ContactChannel {
  readonly label: string;
  readonly value: string;
  readonly note: string;
}

export const HOME_INTRO = {
  eyebrow: 'About EXAMINE',
  title: 'Built for cross-border trade between India and international markets.',
  description:
    'EXAMINE operates across two connected tracks: commodity trading for international buyers and practical export & logistics assistance for Indian sellers who already have overseas buyers.',
} as const;

export const VISITOR_JOURNEYS: readonly VisitorJourney[] = [
  {
    id: 'indian-sellers',
    badge: 'For Indian Sellers',
    title: 'Already have an overseas buyer? We assist with export execution.',
    description:
      'Submit your shipment requirements so our team can review scope, documentation needs, and coordination steps based on your specific commodity and destination.',
    points: [
      'Share product, loading origin, destination, and tentative schedule.',
      'Specify the export or logistics assistance your shipment requires.',
      'Receive structured follow-up from our team after requirement review.',
    ],
    ctaLabel: 'Explore Export & Logistics',
    ctaRoute: '/services',
    secondaryLabel: 'Submit Shipment Inquiry',
    secondaryRoute: '/services',
  },
  {
    id: 'international-buyers',
    badge: 'For International Buyers',
    title: 'Source commodities with clear specifications and availability status.',
    description:
      'Browse our published catalogue, review product details and specifications, check current availability status, and send a direct quotation inquiry.',
    points: [
      'Published products only, with category filtering and search.',
      'Clear availability status without exposing internal stock figures.',
      'Direct product inquiry workflow with unique reference tracking.',
    ],
    ctaLabel: 'Browse Product Catalogue',
    ctaRoute: '/products',
    secondaryLabel: 'Contact Trade Desk',
    secondaryRoute: '/contact',
  },
];

export const COMPANY_STRENGTHS: readonly CompanyPillar[] = [
  {
    eyebrow: '01 · Clarity',
    title: 'Transparent Trade Communication',
    description:
      'Product listings, availability statuses, and export assistance scope are communicated clearly without unconfirmed promises.',
  },
  {
    eyebrow: '02 · Process',
    title: 'Structured Inquiry Handling',
    description:
      'Both commodity and shipment inquiries receive unique reference codes for organized internal review and timely follow-up.',
  },
  {
    eyebrow: '03 · Flexibility',
    title: 'Built for Multiple Commodities',
    description:
      'Our catalogue specifications and shipment inquiry forms adapt to varied commodities, units, and buyer-seller requirements.',
  },
];

export const EXPORT_OVERVIEW_POINTS: readonly string[] = [
  'Requirement review for Indian sellers with confirmed overseas buyers.',
  'Configurable export and logistics coordination based on shipment specifics.',
  'Dedicated shipment inquiry intake without automated or unconfirmed pricing.',
];

export const KNOWLEDGE_CENTRE_ITEMS: readonly KnowledgeArticle[] = [
  {
    id: 'seller-checklist',
    category: 'Export Readiness',
    title: 'Preparing shipment details before requesting export assistance',
    summary:
      'A clear summary of product specifications, quantity units, loading origin, and destination helps speed up initial feasibility review.',
    ctaLabel: 'Open Export & Logistics',
    ctaRoute: '/services',
  },
  {
    id: 'availability-guide',
    category: 'Buying Guide',
    title: 'Understanding product availability statuses in our catalogue',
    summary:
      'Learn what Available, Available on Request, and Currently Unavailable mean when evaluating published commodity listings.',
    ctaLabel: 'Browse Products',
    ctaRoute: '/products',
  },
  {
    id: 'inquiry-workflow',
    category: 'Process',
    title: 'How product and shipment inquiries are reviewed',
    summary:
      'Every submitted inquiry generates a reference code and enters our internal review queue before our team responds with next steps.',
    ctaLabel: 'Contact Our Team',
    ctaRoute: '/contact',
  },
];

export const ABOUT_CONTENT = {
  eyebrow: 'About EXAMINE',
  title: 'Commodity trading and export assistance, structured for reliability.',
  lead: 'EXAMINE supports international trade through two focused capabilities: publishing verified commodity listings for overseas buyers and assisting Indian sellers with export and logistics coordination.',
  pillars: [
    {
      eyebrow: 'Business Model',
      title: 'Two-Sided Trade Support',
      description:
        'We serve international buyers exploring our published products and Indian sellers seeking practical export execution support once they have an overseas buyer.',
    },
    {
      eyebrow: 'Positioning',
      title: 'Factual & Requirement-Driven',
      description:
        'Scope, timelines, documentation, and availability are confirmed per inquiry rather than assumed or promised upfront.',
    },
    {
      eyebrow: 'Approach',
      title: 'Consistent Digital Workflow',
      description:
        'From product discovery to specification review and inquiry submission, every touchpoint is organized around clear communication.',
    },
  ] as readonly CompanyPillar[],
  processSteps: [
    {
      title: '1. Discover or Define Scope',
      description:
        'Buyers browse published products and specifications; sellers outline their commodity, route, and required assistance.',
    },
    {
      title: '2. Submit a Structured Inquiry',
      description:
        'Use the dedicated product inquiry or shipment requirement form to send complete details and receive a reference code.',
    },
    {
      title: '3. Internal Review & Follow-Up',
      description:
        'Our team reviews the request against current availability or operational scope and responds directly with confirmed next steps.',
    },
  ],
} as const;

export const INFRASTRUCTURE_CONTENT = {
  eyebrow: 'Infrastructure',
  title: 'Operational foundation built around careful handling and coordination.',
  lead: 'Specific storage, handling, and logistics arrangements depend on the commodity and shipment requirements. Below is our configurable operational overview—details are confirmed per order or inquiry.',
  sections: [
    {
      id: 'handling',
      eyebrow: 'Operations',
      title: 'Storage & Cargo Handling',
      description:
        'Commodity storage and handling procedures are aligned to the requirements of each published product and confirmed prior to dispatch.',
      items: [
        'Product-specific specification tracking in our internal system.',
        'Batch-level inventory monitoring for internal readiness checks.',
        'Requirement-based coordination for packing and pre-dispatch checks.',
      ],
    },
    {
      id: 'coordination',
      eyebrow: 'Logistics',
      title: 'Export Coordination Workflow',
      description:
        'For Indian sellers with overseas buyers, coordination steps are structured around the actual loading origin, destination, and agreed scope.',
      items: [
        'Centralized intake of origin, destination, quantity, and timeline details.',
        'Structured status tracking from initial inquiry review to closure.',
        'No unconfirmed capacity, port, or transit-time claims.',
      ],
    },
    {
      id: 'documentation',
      eyebrow: 'Compliance',
      title: 'Documentation & Records',
      description:
        'Inquiry records and supporting product documents are managed securely within our internal environment and shared only as appropriate.',
      items: [
        'Private storage for internal documents and product specifications.',
        'Approved public imagery delivered separately for buyer browsing.',
        'Document requests handled directly through product or shipment inquiries.',
      ],
    },
  ] as readonly CompanyPageSection[],
} as const;

export const GLOBAL_NETWORK_CONTENT = {
  eyebrow: 'Global Network',
  title: 'Connecting Indian supply with international trade inquiries.',
  lead: 'EXAMINE is oriented toward cross-border commodity trade and export coordination. Rather than claiming unverified regional offices or fixed partnerships, we evaluate each destination and trade corridor based on the specific inquiry.',
  highlights: [
    {
      eyebrow: 'Origin Focus',
      title: 'India-Based Seller & Commodity Support',
      description:
        'Our export assistance workflow is tailored for Indian sellers who already have overseas buyers and need structured shipment coordination.',
    },
    {
      eyebrow: 'Destination Scope',
      title: 'Inquiry-Based International Reach',
      description:
        'Overseas buyers from international markets can review published products and submit destination details for feasibility and quotation follow-up.',
    },
    {
      eyebrow: 'Corridor Evaluation',
      title: 'Confirmed Per Shipment',
      description:
        'Shipping routes, handling options, and timelines are assessed individually after reviewing commodity specifications, quantity, and destination.',
    },
  ] as readonly CompanyPillar[],
} as const;

export const CONTACT_CONTENT = {
  eyebrow: 'Contact EXAMINE',
  title: 'Start a conversation with our trade team.',
  lead: 'Use the configurable contact channels below or go directly to the product catalogue or export assistance form so your inquiry reaches the right workflow immediately.',
  channels: [
    {
      label: 'Email',
      value: 'contact@example.com',
      note: 'Configurable business email placeholder',
    },
    {
      label: 'Phone / WhatsApp',
      value: '+00 000 000 0000',
      note: 'Configurable phone number placeholder',
    },
    {
      label: 'Office',
      value: 'Configurable Office Address Placeholder',
      note: 'Update in company-content.config.ts once finalized',
    },
  ] as readonly ContactChannel[],
} as const;
