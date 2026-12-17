import { renderTool } from '../../testing/render-tool';
import { SchemaValidatorPage } from './schema-validator-page';

describe('SchemaValidatorPage', () => {
  it('lists the sample data’s problems against the sample schema', async () => {
    const { el } = await renderTool(SchemaValidatorPage);
    expect(el.querySelector('.verdict')!.textContent).toContain('Invalid');
    const problems = el.querySelectorAll('app-problems-list li');
    expect(problems.length).toBeGreaterThanOrEqual(4);
    expect(el.querySelector('app-problems-list')!.textContent).toContain('Missing required property "email"');
  });

  it('takes a schema handed over by the generator', async () => {
    const { el } = await renderTool(SchemaValidatorPage, { text: '{"type":"array","items":{"type":"object"}}', kind: 'json-schema' });
    expect(el.querySelector('.verdict')!.textContent).toContain('Valid: the data matches the schema.');
  });
});
