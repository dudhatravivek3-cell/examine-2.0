import { FooterContactInfo, FooterLinkGroup, NavItem, NavSubItem } from '../../models/navigation.model';

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', path: '/', exact: true },
  {
    label: 'Products',
    path: '/products',
    children: [
      { label: 'Products Overview', path: '/products' },
      { label: 'Commodity Trading', path: '/products', fragment: 'commodities' },
      { label: 'Export Portfolio', path: '/products', fragment: 'exports' },
    ],
  },
  {
    label: 'Services',
    path: '/services',
    children: [
      { label: 'Services Overview', path: '/services' },
      { label: 'Export & Logistics', path: '/services', fragment: 'logistics' },
      { label: 'Global Trade Services', path: '/services', fragment: 'trade' },
    ],
  },
  { label: 'About', path: '/about' },
  { label: 'Global Network', path: '/global-network' },
  { label: 'Insights', path: '/insights' },
  { label: 'Contact', path: '/contact' },
];

export const FOOTER_LINK_GROUPS: readonly FooterLinkGroup[] = [
  {
    title: 'Products',
    links: [
      { label: 'Products Overview', path: '/products' },
      { label: 'Commodity Trading', path: '/products', fragment: 'commodities' },
      { label: 'Export Portfolio', path: '/products', fragment: 'exports' },
    ],
  },
  {
    title: 'Services',
    links: [
      { label: 'Services Overview', path: '/services' },
      { label: 'Export & Logistics', path: '/services', fragment: 'logistics' },
      { label: 'Global Trade Services', path: '/services', fragment: 'trade' },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Home', path: '/' },
      { label: 'About', path: '/about' },
      { label: 'Infrastructure', path: '/infrastructure' },
      { label: 'Global Network', path: '/global-network' },
      { label: 'Gallery', path: '/gallery' },
      { label: 'Insights', path: '/insights' },
      { label: 'Contact', path: '/contact' },
    ],
  },
];

export const FOOTER_CONTACT_PLACEHOLDERS: FooterContactInfo = {
  emailLabel: 'Email',
  emailValue: 'contact@example.com',
  phoneLabel: 'Phone',
  phoneValue: '+00 000 000 0000',
  addressLabel: 'Office',
  addressValue: 'Configurable Office Address Placeholder',
};

export const FOOTER_LEGAL_LINKS: readonly NavSubItem[] = [
  { label: 'Privacy Policy', path: '/contact', fragment: 'privacy' },
  { label: 'Terms of Use', path: '/contact', fragment: 'terms' },
];
