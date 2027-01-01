import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { ensureTestBed } from '../../test-setup';
import { SearchDialog } from './search-dialog';

describe('SearchDialog', () => {
  it('strips HTML tags from Pagefind excerpts', async () => {
    ensureTestBed();
    await TestBed.configureTestingModule({
      imports: [SearchDialog],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SearchDialog);
    expect(fixture.componentInstance.stripTags('<mark>Ciencia</mark> ficción')).toBe('Ciencia ficción');
  });

  it('cleans up pending debounce timer on destroy', async () => {
    ensureTestBed();
    await TestBed.configureTestingModule({
      imports: [SearchDialog],
      providers: [provideRouter([])],
    }).compileComponents();

    const fixture = TestBed.createComponent(SearchDialog);
    const input = fixture.nativeElement.querySelector('#zd-search-input') as HTMLInputElement;
    input.value = 'test';
    input.dispatchEvent(new Event('input'));
    expect(() => fixture.destroy()).not.toThrow();
  });
});
