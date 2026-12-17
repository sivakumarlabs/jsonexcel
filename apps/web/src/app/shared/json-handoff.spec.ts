import { TestBed } from '@angular/core/testing';
import { EngineClient } from '../core/engine/engine-client';
import { ConverterStore } from '../features/converter/converter.store';
import { inPageWorker, settle } from '../testing/in-page-worker';
import { JsonHandoff } from './json-handoff';

describe('JsonHandoff', () => {
  let handoff: JsonHandoff;
  let store: ConverterStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.inject(EngineClient).useTransport(inPageWorker());
    handoff = TestBed.inject(JsonHandoff);
    store = TestBed.inject(ConverterStore);
  });

  it('hands a document to the next tool once', () => {
    handoff.give('{"a":1}', 'a.json');
    expect(handoff.take()).toEqual({ text: '{"a":1}', name: 'a.json' });
    expect(handoff.take()).toBeNull();
  });

  it('gives a document only to a tool of the same kind', () => {
    handoff.give('<a/>', 'a.xml', 'xml');
    expect(handoff.take('json-schema')).toBeNull();
    expect(handoff.take('xml')).toEqual({ text: '<a/>', name: 'a.xml' });
    expect(handoff.take('xml')).toBeNull();
  });

  it("falls back to the converter's JSON, but never to an auto-loaded sample", async () => {
    store.loadSample('orders');
    await settle();
    expect(handoff.take()).toBeNull();

    store.setText('[{"id":1}]', { name: 'mine.json' }, true);
    await settle();
    expect(handoff.take()).toEqual({ text: '[{"id":1}]', name: 'mine.json' });
  });

  it('sends a document to the converter', async () => {
    handoff.toConverter('[1,2]', 'n.json');
    await settle();
    expect(store.text()).toBe('[1,2]');
    expect(store.source().name).toBe('n.json');
  });
});
