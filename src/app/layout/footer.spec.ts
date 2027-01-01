import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { Component } from '@angular/core';
import { afterEach, describe, expect, it } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { SiteFooter } from './footer';

@Component({ standalone: true, template: '' })
class DummyPage {}

function setScrollY(value: number): void {
  Object.defineProperty(window, 'scrollY', {
    value,
    writable: true,
    configurable: true,
  });
}

describe('SiteFooter', () => {
  afterEach(() => {
    setScrollY(0);
  });

  it('is hidden at the top of home and becomes visible after scrolling', async () => {
    setScrollY(0);
    ensureTestBed();
    await TestBed.configureTestingModule({
      imports: [SiteFooter],
      providers: [
        provideRouter([
          { path: '', component: DummyPage },
          { path: 'archivo', component: DummyPage },
        ]),
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');

    const fixture = TestBed.createComponent(SiteFooter);
    fixture.detectChanges();

    const footer = fixture.nativeElement.querySelector('footer') as HTMLElement;
    expect(fixture.componentInstance.isVisible()).toBe(false);
    expect(footer.hasAttribute('inert')).toBe(true);

    setScrollY(120);
    window.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();

    expect(fixture.componentInstance.isVisible()).toBe(true);
    expect(footer.hasAttribute('inert')).toBe(false);
  });

  it('stays visible on non-home routes even when scrollY is 0', async () => {
    setScrollY(0);
    ensureTestBed();
    await TestBed.configureTestingModule({
      imports: [SiteFooter],
      providers: [
        provideRouter([
          { path: '', component: DummyPage },
          { path: 'archivo', component: DummyPage },
        ]),
      ],
    }).compileComponents();

    const router = TestBed.inject(Router);
    await router.navigateByUrl('/archivo');

    const fixture = TestBed.createComponent(SiteFooter);
    fixture.detectChanges();

    const footer = fixture.nativeElement.querySelector('footer') as HTMLElement;
    expect(fixture.componentInstance.isVisible()).toBe(true);
    expect(footer.hasAttribute('inert')).toBe(false);
  });
});
