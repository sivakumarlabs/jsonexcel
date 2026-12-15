import { TestBed } from '@angular/core/testing';
import { ViewDocument, pathKey, type NodePath } from '@jsonexcel/engine';
import { JsonTree } from './json-tree';

function rowsFor(json: unknown, expanded: NodePath[]) {
  const { doc } = ViewDocument.load(JSON.stringify(json));
  return doc!.rows({ expandAll: false, toggled: expanded.map(pathKey) }).rows;
}

describe('JsonTree', () => {
  async function render(rows: ReturnType<typeof rowsFor>, active: string | null = null) {
    const fixture = TestBed.createComponent(JsonTree);
    fixture.componentRef.setInput('rows', rows);
    fixture.componentRef.setInput('active', active);
    await fixture.whenStable();
    const tree = fixture.componentInstance;
    const events: string[] = [];
    tree.toggle.subscribe((p) => events.push(`toggle ${pathKey(p)}`));
    tree.more.subscribe((m) => events.push(`more ${pathKey(m.path)} ${m.next}`));
    tree.copyValue.subscribe((p) => events.push(`value ${pathKey(p)}`));
    tree.copyPath.subscribe((p) => events.push(`path ${pathKey(p)}`));
    const el = fixture.nativeElement as HTMLElement;
    const key = async (k: string) => {
      el.querySelector('[role=tree]')!.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }));
      await fixture.whenStable();
    };
    return { fixture, tree, events, el, key };
  }

  it('renders rows as an ARIA tree with one tab stop and highlighted matches', async () => {
    const { el, fixture } = await render(rowsFor({ user: { name: 'Ada' } }, [[], ['user']]));
    fixture.componentRef.setInput('query', 'na');
    await fixture.whenStable();
    const items = [...el.querySelectorAll('[role=treeitem]')];
    expect(items.map((i) => i.getAttribute('aria-level'))).toEqual(['1', '2', '3']);
    expect(items[0]!.getAttribute('aria-expanded')).toBe('true');
    expect(items[2]!.getAttribute('aria-expanded')).toBeNull();
    expect(items.filter((i) => i.getAttribute('tabindex') === '0')).toHaveLength(1);
    expect(items[2]!.textContent!.replace(/\s+/g, '')).toBe('name:"Ada"Copy');
    expect([...el.querySelectorAll('mark')].map((m) => m.textContent)).toEqual(['na']);
  });

  it('moves, expands, collapses and copies with the keyboard', async () => {
    const rows = rowsFor({ user: { name: 'Ada', langs: ['en'] } }, [[], ['user']]);
    const { tree, events, key } = await render(rows, pathKey(['user', 'name']));
    await key('ArrowDown');
    expect(tree.active()).toBe(pathKey(['user', 'langs']));
    await key('ArrowRight');
    await key('ArrowUp');
    await key('ArrowLeft');
    expect(tree.active()).toBe(pathKey(['user']));
    await key('ArrowLeft');
    await key('c');
    await key('P');
    await key('Home');
    expect(tree.active()).toBe(pathKey([]));
    await key('End');
    expect(tree.active()).toBe(pathKey(['user', 'langs']));
    expect(events).toEqual([
      `toggle ${pathKey(['user', 'langs'])}`,
      `toggle ${pathKey(['user'])}`,
      `value ${pathKey(['user'])}`,
      `path ${pathKey(['user'])}`,
    ]);
  });

  it('loads the next page from a "more" row', async () => {
    const rows = rowsFor({ list: Array.from({ length: 60 }, (_, i) => i) }, [[], ['list']]);
    const { el, events, key, tree } = await render(rows);
    const more = el.querySelector('.more')!;
    expect(more.textContent!.replace(/\s+/g, ' ').trim()).toBe('10 more items · Show next 10');
    (more as HTMLElement).click();
    await key('Enter');
    expect(tree.active()).toBe(`more:${pathKey(['list'])}`);
    expect(events).toEqual([`more ${pathKey(['list'])} 60`, `more ${pathKey(['list'])} 60`]);
  });
});
