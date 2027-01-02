import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { SiteFooter } from './footer';

function setScrollY(value: number): void {
  Object.defineProperty(window, 'scrollY', { value, configurable: true, writable: true });
  window.dispatchEvent(new Event('scroll'));
}

describe('SiteFooter', () => {
  beforeEach(() => {
    ensureTestBed();
    Object.defineProperty(document.documentElement, 'scrollHeight', {
      value: 2000,
      configurable: true,
    });
    Object.defineProperty(window, 'innerHeight', {
      value: 800,
      configurable: true,
    });
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 0;
    });
    setScrollY(0);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setScrollY(0);
  });

  it('hides at top, shows on scroll down, and hides again on scroll up', async () => {
    await TestBed.configureTestingModule({
      imports: [SiteFooter],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SiteFooter);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(comp.isVisible()).toBe(false);

    // Accumulate small scroll increments (trackpad behavior)
    setScrollY(25);
    setScrollY(30);
    setScrollY(35);
    expect(comp.isVisible()).toBe(true);

    // Scroll back up past threshold
    setScrollY(20);
    expect(comp.isVisible()).toBe(false);
  });

  it('shows Subir button past 320px and hides immediately on click', async () => {
    const scrollToSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);

    await TestBed.configureTestingModule({
      imports: [SiteFooter],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SiteFooter);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    expect(comp.showScrollTop()).toBe(false);

    setScrollY(400);
    fixture.detectChanges();
    expect(comp.showScrollTop()).toBe(true);

    const btn = fixture.nativeElement.querySelector('button[aria-label="Volver arriba"]') as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn?.textContent).toContain('Subir');

    btn?.click();
    fixture.detectChanges();
    expect(comp.showScrollTop()).toBe(false);
    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: 'instant' });
  });

  it('stays visible when scrolled to the bottom of the page', async () => {
    await TestBed.configureTestingModule({
      imports: [SiteFooter],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SiteFooter);
    fixture.detectChanges();
    setScrollY(1200);
    expect(fixture.componentInstance.isVisible()).toBe(true);
  });
});
