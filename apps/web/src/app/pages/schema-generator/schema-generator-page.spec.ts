import { renderTool } from '../../testing/render-tool';
import { SchemaGeneratorPage } from './schema-generator-page';

describe('SchemaGeneratorPage', () => {
  it('infers a 2020-12 schema with required keys and formats', async () => {
    const { output } = await renderTool(SchemaGeneratorPage, { text: '[{"id":1,"email":"a@example.com"},{"id":2,"email":"b@example.com"}]' });
    const schema = JSON.parse(output()!);
    expect(schema.$schema).toContain('2020-12');
    expect(schema.items.required).toEqual(['id', 'email']);
    expect(schema.items.properties.email.format).toBe('email');
  });
});
