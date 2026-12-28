export interface AssistanceSection {
  readonly id: string;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
}

export interface AssistanceProcessStep {
  readonly step: string;
  readonly title: string;
  readonly description: string;
}

export const EXPORT_ASSISTANCE_SECTIONS: readonly AssistanceSection[] = [
  {
    id: 'documentation',
    eyebrow: 'Compliance & Paperwork',
    title: 'Export Documentation Coordination',
    description:
      'Guidance on preparing standard shipment paperwork based on commodity type and buyer requirements.',
  },
  {
    id: 'freight',
    eyebrow: 'Dispatch Planning',
    title: 'Freight & Logistics Coordination',
    description:
      'Support coordinating origin-to-destination shipment requirements with confirmed logistics partners.',
  },
  {
    id: 'customs',
    eyebrow: 'Border Readiness',
    title: 'Clearance Process Assistance',
    description:
      'Assistance organizing commercial details needed for export clearance reviews prior to dispatch.',
  },
  {
    id: 'advisory',
    eyebrow: 'Shipment Review',
    title: 'Requirement Assessment',
    description:
      'Structured review of your confirmed buyer inquiry to align scope, packaging notes, and documentation.',
  },
];

export const EXPORT_PROCESS_STEPS: readonly AssistanceProcessStep[] = [
  {
    step: '01',
    title: 'Share Shipment Requirements',
    description:
      'Submit your commodity, quantity, origin, destination, and assistance needed using the form below.',
  },
  {
    step: '02',
    title: 'Internal Review',
    description:
      'Our team reviews the request details against available coordination options for your specific shipment.',
  },
  {
    step: '03',
    title: 'Follow-Up & Coordination',
    description:
      'We contact you using your provided details with applicable next steps and any clarifications required.',
  },
];

export const SHIPMENT_ASSISTANCE_OPTIONS: readonly string[] = [
  'Export Documentation Coordination',
  'Freight & Logistics Coordination',
  'Clearance Process Assistance',
  'Packaging & Inspection Coordination',
  'General Shipment Consultation',
];

export const SHIPMENT_QUANTITY_UNITS: readonly string[] = [
  'MT',
  'kg',
  'Containers',
  'PCS',
  'Bags',
  'Carats',
  'Cartons',
];
