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
