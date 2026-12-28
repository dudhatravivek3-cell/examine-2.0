import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  EXPORT_ASSISTANCE_SECTIONS,
  EXPORT_PROCESS_STEPS,
  SHIPMENT_ASSISTANCE_OPTIONS,
  SHIPMENT_QUANTITY_UNITS,
} from '../../core/config/export-logistics.config';
import { ShipmentInquiryReceipt } from '../../models/shipment-inquiry.model';
import { ShipmentInquiryService } from '../../services/shipment-inquiry.service';
import { ButtonComponent, CardComponent, FormFieldComponent } from '../../shared';

@Component({
  selector: 'app-services',
  standalone: true,
  imports: [ReactiveFormsModule, CardComponent, ButtonComponent, FormFieldComponent],
  templateUrl: './services.component.html',
  styleUrl: './services.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ServicesComponent {
  private readonly fb = inject(FormBuilder);
  private readonly shipmentService = inject(ShipmentInquiryService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly assistanceSections = EXPORT_ASSISTANCE_SECTIONS;
  protected readonly processSteps = EXPORT_PROCESS_STEPS;
  protected readonly assistanceOptions = SHIPMENT_ASSISTANCE_OPTIONS;
  protected readonly quantityUnits = SHIPMENT_QUANTITY_UNITS;

  protected readonly selectedServices = signal<string[]>([]);
  protected readonly submitting = signal(false);
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly receipt = signal<ShipmentInquiryReceipt | null>(null);

  protected readonly shipmentForm = this.fb.nonNullable.group({
    contactName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]],
    companyName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
    phone: ['', [Validators.required, Validators.minLength(6), Validators.maxLength(30)]],
    country: ['India', [Validators.required, Validators.minLength(2), Validators.maxLength(80)]],
    productName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    quantity: [1, [Validators.required, Validators.min(0.01)]],
    unit: ['MT', [Validators.required, Validators.maxLength(30)]],
    origin: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    destination: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]],
    expectedShipmentDate: [''],
    additionalRequirements: ['', [Validators.maxLength(2000)]],
    website: [''],
  });

  protected scrollToForm(): void {
    document.getElementById('shipment-inquiry-form')?.scrollIntoView({ behavior: 'smooth' });
  }

  protected isServiceSelected(service: string): boolean {
    return this.selectedServices().includes(service);
  }

  protected toggleService(service: string): void {
    this.selectedServices.update((current) =>
      current.includes(service)
        ? current.filter((item) => item !== service)
        : [...current, service],
    );
  }

  protected getError(
    field:
      | 'contactName'
      | 'companyName'
      | 'email'
      | 'phone'
      | 'country'
      | 'productName'
      | 'quantity'
      | 'unit'
      | 'origin'
      | 'destination',
  ): string {
    const ctrl = this.shipmentForm.controls[field];
    if (!ctrl.touched && !ctrl.dirty) return '';
    if (ctrl.hasError('required')) return 'This field is required.';
    if (field === 'email' && ctrl.hasError('email')) return 'Enter a valid email address.';
    if (field === 'quantity' && ctrl.hasError('min')) return 'Enter a positive quantity.';
    if (ctrl.hasError('minlength')) return 'Value is too short.';
    return '';
  }

  protected onSubmit(): void {
    this.errorMessage.set(null);
    if (this.shipmentForm.invalid) {
      this.shipmentForm.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    const raw = this.shipmentForm.getRawValue();

    this.shipmentService
      .submitShipmentInquiry({
        contactName: raw.contactName,
        companyName: raw.companyName,
        email: raw.email,
        phone: raw.phone,
        country: raw.country,
        productName: raw.productName,
        quantity: raw.quantity,
        unit: raw.unit,
        origin: raw.origin,
        destination: raw.destination,
        expectedShipmentDate: raw.expectedShipmentDate || undefined,
        requiredServices: this.selectedServices(),
        additionalRequirements: raw.additionalRequirements,
        website: raw.website,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.submitting.set(false)),
      )
      .subscribe({
        next: (result) => {
          this.receipt.set(result);
          this.selectedServices.set([]);
          this.shipmentForm.reset({
            contactName: '',
            companyName: '',
            email: '',
            phone: '',
            country: 'India',
            productName: '',
            quantity: 1,
            unit: 'MT',
            origin: '',
            destination: '',
            expectedShipmentDate: '',
            additionalRequirements: '',
            website: '',
          });
        },
        error: (err: unknown) => {
          this.errorMessage.set(this.shipmentService.extractErrorMessage(err));
        },
      });
  }

  protected submitAnother(): void {
    this.receipt.set(null);
    this.errorMessage.set(null);
  }
}
