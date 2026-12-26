import { TestBed } from '@angular/core/testing';
import { JsonEditor } from './json-editor';

function pasteEvent(text: string): Event {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
  return event;
}

describe('JsonEditor paste', () => {
  const original = document.execCommand;
  let commands: string[];

  beforeEach(() => {
    commands = [];
    document.execCommand = ((command: string) => (commands.push(command), true)) as typeof document.execCommand;
  });
  afterEach(() => (document.execCommand = original));

  async function editor(value: string) {
    const fixture = TestBed.createComponent(JsonEditor);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('label', 'Input');
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector('textarea')!;
  }

  it('deletes the selection before pasting many lines, and leaves the paste to the browser', async () => {
    const area = await editor('{"a": 1}');
    area.setSelectionRange(0, area.value.length);
    const event = pasteEvent('x\n'.repeat(5000));
    area.dispatchEvent(event);
    expect(commands).toEqual(['delete']);
    expect(event.defaultPrevented).toBe(false);
  });

  it('leaves small pastes, and pastes without a selection, alone', async () => {
    const area = await editor('{"a": 1}');
    area.setSelectionRange(0, area.value.length);
    area.dispatchEvent(pasteEvent('[1, 2]\n'));
    area.setSelectionRange(2, 2);
    area.dispatchEvent(pasteEvent('x\n'.repeat(5000)));
    expect(commands).toEqual([]);
  });
});

describe('JsonEditor colouring', () => {
  async function render(value: string, syntax?: 'auto' | 'json' | 'xml' | 'none') {
    const fixture = TestBed.createComponent(JsonEditor);
    fixture.componentRef.setInput('value', value);
    fixture.componentRef.setInput('label', 'Input');
    if (syntax) fixture.componentRef.setInput('syntax', syntax);
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, host: fixture.nativeElement as HTMLElement };
  }

  const classes = (host: HTMLElement) => [...host.querySelectorAll('.colors span[class]:not(.ln)')].map((s) => `${s.className.split(' ')[0]}:${s.textContent}`);

  it('draws JSON in the approved colours behind the textarea, hidden from screen readers', async () => {
    const { host } = await render('{"id": 7, "ok": true}');
    expect(host.querySelector('.colors-clip')?.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('textarea')!.classList).toContain('colored');
    expect(classes(host)).toEqual(['p:{', 'k:"id"', 'p::', 'n:7', 'p:,', 'k:"ok"', 'p::', 'b:true', 'p:}']);
    expect(host.querySelector('.colors')!.textContent).toBe('{"id": 7, "ok": true}');
  });

  it('colours XML, and leaves CSV and switched-off editors plain', async () => {
    expect(classes((await render('<a id="1"/>')).host)).toEqual(['p:<', 'k:a', 'b:id', 'p:=', 's:"', 's:1"', 'p:/>']);
    for (const [text, syntax] of [['name,team\nAda,7', undefined], ['{"a": 1}', 'none']] as const) {
      const { host } = await render(text, syntax);
      expect(host.querySelector('.colors')).toBeNull();
      expect(host.querySelector('textarea')!.classList).not.toContain('colored');
    }
  });

  it('follows typing at once, before the page passes the new value back', async () => {
    const { fixture, host } = await render('{"a": 1}');
    const area = host.querySelector('textarea')!;
    area.value = '{"b": 2}';
    area.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    await fixture.whenStable();
    expect(host.querySelector('.colors')!.textContent).toBe('{"b": 2}');
  });

  it('draws only the lines in view of a long document', async () => {
    const lines = Array.from({ length: 5000 }, (_, i) => `  "k${i}": ${i},`);
    const { host } = await render(['{', ...lines, '}'].join('\n'));
    const drawn = host.querySelectorAll('.colors .ln').length;
    expect(drawn).toBeGreaterThan(30);
    expect(drawn).toBeLessThan(200);
  });
});
