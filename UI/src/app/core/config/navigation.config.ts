import { NavItem } from '../../models/navigation.model';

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
