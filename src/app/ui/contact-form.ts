import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { FormField, email, form, required, submit } from '@angular/forms/signals';
import { loadTurnstile } from './turnstile-loader';

const CONTACT_ENDPOINT = '/api/contact';
export const DEFAULT_TURNSTILE_SITEKEY = '0x4AAAAAAHNl-8FxikgI2sMR';

export interface ContactFormModel {
  name: string;
  email: string;
  message: string;
  website: string;
}

@Component({
  selector: 'zd-contact-form',
  standalone: true,
  imports: [FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-labelledby="contact-form-heading"
      class="mt-12 border-t border-[var(--zd-border-hairline)] pt-10"
    >
      <h2 id="contact-form-heading" class="zd-eyebrow-heading m-0 mb-5">Contacto</h2>

      @if (submitted()) {
        <div
          role="status"
          aria-live="polite"
          class="rounded-[var(--zd-radius-md)] border border-[var(--zd-border-hairline)] bg-[var(--zd-bg-surface)] p-6"
        >
          <p class="m-0 text-base font-semibold text-[var(--zd-text-primary)]">Mensaje enviado</p>
          <p class="mt-1.5 mb-0 text-base text-[var(--zd-text-secondary)]">
            Gracias por escribir. Tu mensaje fue recibido correctamente.
          </p>
        </div>
      } @else {
        <form
          (submit)="onSubmit($event)"
          class="grid grid-cols-1 gap-5 sm:grid-cols-2"
          toolname="send_contact_message"
          tooldescription="Send a contact message to the author of ZorphDark (Alejandro Cuba Ruiz). Requires user verification and confirmation before submission."
          novalidate
        >
          <input
            type="text"
            name="website"
            [formField]="contactForm.website"
            tabindex="-1"
            autocomplete="off"
            class="hidden"
            aria-hidden="true"
          />

          <div class="flex flex-col gap-1.5">
            <label for="zd-contact-name" class="text-base text-[var(--zd-text-primary)]">
              Nombre
            </label>
            <input
              id="zd-contact-name"
              name="name"
              type="text"
              autocomplete="name"
              [formField]="contactForm.name"
              [attr.aria-invalid]="nameError() ? 'true' : null"
              [attr.aria-describedby]="nameError() ? 'zd-contact-name-error' : null"
              toolparamdescription="Full name of the sender."
              placeholder="Tu nombre"
              class="min-h-11 rounded-[var(--zd-radius-sm)] border border-[var(--zd-border-hairline)] bg-[var(--zd-bg-surface)] px-3.5 text-base text-[var(--zd-text-primary)] placeholder:text-[var(--zd-text-muted)] transition-colors focus:border-[var(--zd-accent-sage)]"
            />
            @if (nameError(); as err) {
              <span id="zd-contact-name-error" class="text-sm text-[var(--zd-danger-text)]">
                {{ err }}
              </span>
            }
          </div>

          <div class="flex flex-col gap-1.5">
            <label for="zd-contact-email" class="text-base text-[var(--zd-text-primary)]">
              Correo electrónico
            </label>
            <input
              id="zd-contact-email"
              name="email"
              type="email"
              autocomplete="email"
              [formField]="contactForm.email"
              [attr.aria-invalid]="emailError() ? 'true' : null"
              [attr.aria-describedby]="emailError() ? 'zd-contact-email-error' : null"
              toolparamdescription="Valid email address where the author can reply."
              placeholder="nombre@dominio.com"
              class="min-h-11 rounded-[var(--zd-radius-sm)] border border-[var(--zd-border-hairline)] bg-[var(--zd-bg-surface)] px-3.5 text-base text-[var(--zd-text-primary)] placeholder:text-[var(--zd-text-muted)] transition-colors focus:border-[var(--zd-accent-sage)]"
            />
            @if (emailError(); as err) {
              <span id="zd-contact-email-error" class="text-sm text-[var(--zd-danger-text)]">
                {{ err }}
              </span>
            }
          </div>

          <div class="flex flex-col gap-1.5 sm:col-span-2">
            <label for="zd-contact-message" class="text-base text-[var(--zd-text-primary)]">
              Mensaje
            </label>
            <textarea
              id="zd-contact-message"
              name="message"
              rows="5"
              [formField]="contactForm.message"
              [attr.aria-invalid]="messageError() ? 'true' : null"
              [attr.aria-describedby]="messageError() ? 'zd-contact-message-error' : null"
              toolparamdescription="Body text of the message to send to Alejandro Cuba Ruiz."
              placeholder="¿Qué tienes en mente?"
              class="min-h-32 resize-y rounded-[var(--zd-radius-sm)] border border-[var(--zd-border-hairline)] bg-[var(--zd-bg-surface)] p-3.5 text-base leading-relaxed text-[var(--zd-text-primary)] placeholder:text-[var(--zd-text-muted)] transition-colors focus:border-[var(--zd-accent-sage)]"
            ></textarea>
            @if (messageError(); as err) {
              <span id="zd-contact-message-error" class="text-sm text-[var(--zd-danger-text)]">
                {{ err }}
              </span>
            }
          </div>

          <div #turnstileContainer class="sm:col-span-2"></div>

          @if (submitError(); as errorKind) {
            <p role="alert" class="m-0 text-base text-[var(--zd-danger-text)] sm:col-span-2">
              @if (errorKind === 'turnstile') {
                Por favor, completa la verificación antes de enviar.
              } @else {
                No se pudo enviar el mensaje. Intenta de nuevo más tarde o escribe a
                <a href="mailto:hola@zorphdark.com">hola&#64;zorphdark.com</a>.
              }
            </p>
          }

          <div class="sm:col-span-2">
            <button
              type="submit"
              [disabled]="isSubmitting()"
              [attr.aria-busy]="isSubmitting()"
              class="zd-button"
            >
              {{ isSubmitting() ? 'Enviando…' : 'Enviar mensaje' }}
            </button>
          </div>
        </form>
      }
    </section>
  `,
})
export class ContactForm {
  private readonly destroyRef = inject(DestroyRef);
  private readonly turnstileContainer = viewChild<ElementRef<HTMLElement>>('turnstileContainer');

  readonly sitekey = input<string>(DEFAULT_TURNSTILE_SITEKEY);

  readonly model = signal<ContactFormModel>({
    name: '',
    email: '',
    message: '',
    website: '',
  });

  readonly contactForm = form(this.model, (schema) => {
    required(schema.name, { message: 'Este campo es obligatorio.' });
    required(schema.email, { message: 'Este campo es obligatorio.' });
    email(schema.email, { message: 'Introduce un correo electrónico válido.' });
    required(schema.message, { message: 'Este campo es obligatorio.' });
  });

  readonly submitted = signal(false);
  readonly submitError = signal<'turnstile' | 'network' | null>(null);
  readonly isSubmitting = computed(() => this.contactForm().submitting());

  private turnstileWidgetId: string | null = null;
  private turnstileToken = '';
  private destroyed = false;

  readonly nameError = computed(() => {
    const field = this.contactForm.name();
    return field.touched() ? (field.errors()[0]?.message ?? null) : null;
  });
  readonly emailError = computed(() => {
    const field = this.contactForm.email();
    return field.touched() ? (field.errors()[0]?.message ?? null) : null;
  });
  readonly messageError = computed(() => {
    const field = this.contactForm.message();
    return field.touched() ? (field.errors()[0]?.message ?? null) : null;
  });

  constructor() {
    afterRenderEffect(() => {
      const el = this.turnstileContainer()?.nativeElement;
      if (!el) {
        this.removeTurnstile();
        return;
      }
      void this.mountTurnstile();
    });

    this.destroyRef.onDestroy(() => {
      this.destroyed = true;
      this.removeTurnstile();
    });
  }

  private removeTurnstile(): void {
    this.turnstileToken = '';
    if (this.turnstileWidgetId && typeof window !== 'undefined') {
      window.turnstile?.remove(this.turnstileWidgetId);
      this.turnstileWidgetId = null;
    }
  }

  private async mountTurnstile(): Promise<void> {
    const el = this.turnstileContainer()?.nativeElement;
    if (!el || this.turnstileWidgetId || this.destroyed) return;
    const api = await loadTurnstile();
    if (!api || this.destroyed || !this.turnstileContainer()?.nativeElement) return;
    this.turnstileWidgetId = api.render(el, {
      sitekey: this.sitekey(),
      action: 'contact',
      theme: 'dark',
      callback: (token) => {
        this.turnstileToken = token;
        if (this.submitError() === 'turnstile') {
          this.submitError.set(null);
        }
      },
      'expired-callback': () => {
        this.turnstileToken = '';
      },
      'error-callback': () => {
        this.turnstileToken = '';
      },
    });
  }

  private resetTurnstile(): void {
    this.turnstileToken = '';
    if (this.turnstileWidgetId && typeof window !== 'undefined') {
      window.turnstile?.reset(this.turnstileWidgetId);
    }
  }

  async onSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (this.isSubmitting()) return;

    await submit(this.contactForm, async () => {
      const data = this.model();
      if (data.website.trim()) {
        return;
      }

      this.submitError.set(null);
      if (!this.turnstileToken) {
        this.submitError.set('turnstile');
        return;
      }

      try {
        const res = await fetch(CONTACT_ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: data.name.trim(),
            email: data.email.trim(),
            message: data.message.trim(),
            website: data.website,
            'cf-turnstile-response': this.turnstileToken,
          }),
        });
        if (!res.ok) throw new Error('Request failed');
        if (this.destroyed) return;
        this.submitted.set(true);
      } catch {
        if (this.destroyed) return;
        this.submitError.set('network');
      } finally {
        if (!this.destroyed && !this.submitted()) {
          this.resetTurnstile();
        }
      }
    });
  }
}
