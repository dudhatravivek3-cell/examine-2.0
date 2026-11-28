import { NavItem } from '../../models/navigation.model';

export const PRIMARY_NAV_ITEMS: readonly NavItem[] = [
  { label: 'Home', path: '/', exact: true },
  { label: 'Products', path: '/products' },
  { label: 'Services', path: '/services' },
  { label: 'About', path: '/about' },
  { label: 'Global Network', path: '/global-network' },
  { label: 'Insights', path: '/insights' },
  { label: 'Contact', path: '/contact' },
];
