import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SITE } from '../../core/site';
import { TermsPage } from './terms-page';

describe('TermsPage', () => {
  it('names the owner, the governing law and links the licences', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(TermsPage);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const text = el.textContent!.replace(/\s+/g, ' ');
    expect(text).toContain(`${SITE.brand} is the trading name of ${SITE.owner}, an individual in India`);
    expect(text).toContain('governed by the laws of India');
    expect(text).toContain('"as is"');
    const hrefs = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(hrefs).toContain('/privacy');
    expect(hrefs).toContain('/third-party-licenses.txt');
    expect(hrefs).toContain(SITE.github);
    expect(el.querySelectorAll('h1')).toHaveLength(1);
  });
});
