import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { ContactForm } from './contact-form';

describe('ContactForm', () => {
  beforeEach(() => {
    ensureTestBed();
    window.turnstile = {
      render: vi.fn((_el, opts) => {
        opts.callback?.('test-turnstile-token');
        return 'widget-1';
      }),
      reset: vi.fn(),
      remove: vi.fn(),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    delete window.turnstile;
  });

  it('validates required fields and email format via Signal Forms and exposes WebMCP attributes', async () => {
    await TestBed.configureTestingModule({ imports: [ContactForm] }).compileComponents();
    const fixture = TestBed.createComponent(ContactForm);
    fixture.detectChanges();

    const formEl = fixture.nativeElement.querySelector('form') as HTMLFormElement | null;
    expect(formEl?.getAttribute('toolname')).toBe('send_contact_message');
    expect(formEl?.getAttribute('tooldescription')).toBeTruthy();
    expect(formEl?.hasAttribute('toolautosubmit')).toBe(false);
    expect(formEl?.querySelector('#zd-contact-name')?.getAttribute('toolparamdescription')).toBeTruthy();
    expect(formEl?.querySelector('#zd-contact-email')?.getAttribute('toolparamdescription')).toBeTruthy();
    expect(formEl?.querySelector('#zd-contact-message')?.getAttribute('toolparamdescription')).toBeTruthy();

    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const comp = fixture.componentInstance;
    comp.model.update((m) => ({ ...m, email: 'not-an-email' }));
    await comp.onSubmit(new Event('submit'));
    fixture.detectChanges();

    expect(fetchSpy).not.toHaveBeenCalled();
    expect(comp.nameError()).toBe('Este campo es obligatorio.');
    expect(comp.emailError()).toBe('Introduce un correo electrónico válido.');
    expect(comp.messageError()).toBe('Este campo es obligatorio.');
  });

  it('posts JSON payload with Turnstile token and shows confirmation state', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    await TestBed.configureTestingModule({ imports: [ContactForm] }).compileComponents();
    const fixture = TestBed.createComponent(ContactForm);
    fixture.detectChanges();
    await fixture.whenStable();

    const comp = fixture.componentInstance;
    comp.model.set({
      name: 'Ada',
      email: 'ada@example.com',
      message: 'Hola ZorphDark',
      website: '',
    });
    await comp.onSubmit(new Event('submit'));
    fixture.detectChanges();

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/contact',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          name: 'Ada',
          email: 'ada@example.com',
          message: 'Hola ZorphDark',
          website: '',
          'cf-turnstile-response': 'test-turnstile-token',
        }),
      }),
    );
    expect(fixture.nativeElement.textContent).toContain('Mensaje enviado');
  });

  it('ignores honeypot submissions silently', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    await TestBed.configureTestingModule({ imports: [ContactForm] }).compileComponents();
    const fixture = TestBed.createComponent(ContactForm);
    fixture.detectChanges();
    await fixture.whenStable();

    const comp = fixture.componentInstance;
    comp.model.set({
      name: 'Bot',
      email: 'bot@spam.example',
      message: 'Buy now',
      website: 'https://spam.example',
    });
    await comp.onSubmit(new Event('submit'));

    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
