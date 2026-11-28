import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  FOOTER_CONTACT_PLACEHOLDERS,
  FOOTER_LEGAL_LINKS,
  FOOTER_LINK_GROUPS,
} from '../../core/config/navigation.config';
import { FooterContactInfo, FooterLinkGroup, NavSubItem } from '../../models/navigation.model';

@Component({
  selector: 'app-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './footer.component.html',
  styleUrl: './footer.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FooterComponent {
  readonly description = input<string>(
    'International trade, commodity trading, and export logistics connectivity.',
  );
  readonly linkGroups = input<readonly FooterLinkGroup[]>(FOOTER_LINK_GROUPS);
  readonly contactInfo = input<FooterContactInfo>(FOOTER_CONTACT_PLACEHOLDERS);
  readonly legalLinks = input<readonly NavSubItem[]>(FOOTER_LEGAL_LINKS);

  protected readonly currentYear = new Date().getFullYear();
}
