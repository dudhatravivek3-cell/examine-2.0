export interface NavSubItem {
  label: string;
  path: string;
  fragment?: string;
}

export interface NavItem {
  label: string;
  path: string;
  exact?: boolean;
  children?: readonly NavSubItem[];
}
