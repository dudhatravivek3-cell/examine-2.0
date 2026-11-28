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

export interface FooterLinkGroup {
  title: string;
  links: readonly NavSubItem[];
}

export interface FooterContactInfo {
  emailLabel: string;
  emailValue: string;
  phoneLabel: string;
  phoneValue: string;
  addressLabel: string;
  addressValue: string;
}
