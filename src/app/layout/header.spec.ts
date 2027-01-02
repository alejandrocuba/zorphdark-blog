import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { SiteHeader } from './header';

function setScrollY(value: number): void {
  Object.defineProperty(window, 'scrollY', { value, configurable: true, writable: true });
  window.dispatchEvent(new Event('scroll'));
}

describe('SiteHeader', () => {
  beforeEach(() => {
    ensureTestBed();
    setScrollY(0);
  });

  afterEach(() => {
    setScrollY(0);
  });

  it('renders ZorphDark wordmark and stays visible at top of page', async () => {
    await TestBed.configureTestingModule({
      imports: [SiteHeader],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SiteHeader);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const wordmark = el.querySelector('.zd-brand-wordmark');
    expect(wordmark?.textContent?.trim()).toBe('ZorphDark');
    expect(fixture.componentInstance.isVisible()).toBe(true);
    expect(fixture.componentInstance.isScrolled()).toBe(false);
  });

  it('hides on scroll down past threshold and reveals on scroll up', async () => {
    await TestBed.configureTestingModule({
      imports: [SiteHeader],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SiteHeader);
    fixture.detectChanges();
    const comp = fixture.componentInstance;

    // Small smooth-scroll steps accumulate beyond 24px threshold (past 80px top zone)
    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0);
      return 0;
    });
    setScrollY(90);
    setScrollY(105);
    setScrollY(120);
    expect(comp.isVisible()).toBe(false);
    // Homepage header border stays hidden until past half the viewport
    expect(comp.isScrolled()).toBe(false);

    // Past half viewport shows border/overlay
    setScrollY(window.innerHeight * 0.5 + 20);
    expect(comp.isScrolled()).toBe(true);

    // Scroll back up past threshold
    setScrollY(90);
    expect(comp.isVisible()).toBe(true);
    expect(comp.isScrolled()).toBe(false);

    // Return to top
    setScrollY(0);
    expect(comp.isVisible()).toBe(true);
    expect(comp.isScrolled()).toBe(false);
    rafSpy.mockRestore();
  });
});
