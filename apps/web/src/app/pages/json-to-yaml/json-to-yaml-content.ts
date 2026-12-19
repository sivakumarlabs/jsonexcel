import type { GuideContent } from '../../shared/tool-guide/tool-guide';

export const JSON_TO_YAML_GUIDE: GuideContent = {
  howTo: {
    title: 'How to convert JSON to YAML',
    steps: [
      { lead: 'Paste your JSON', text: 'or drop a .json file. It’s converted as you type.' },
      { lead: 'Pick the style', text: 'you need: 2 or 4 spaces, and lists indented under their key or aligned with it (as in Kubernetes files).' },
      { lead: 'Copy or download', text: 'the YAML as a .yaml file.' },
    ],
  },
  table: {
    title: 'How JSON maps to YAML',
    intro: 'Objects become indented keys, arrays become “- ” items, and values keep their types. Text that YAML would read as something else is quoted.',
    columns: ['JSON', 'Example', 'YAML'],
    rows: [
      ['Object', '{"city": "Lisbon"}', 'city: Lisbon'],
      ['Array', '"tags": ["a", "b"]', 'tags: then - a and - b on their own lines'],
      ['Text that looks like another type', '"version": "1.0"', 'version: "1.0" (quoted, so it stays text)'],
      ['Yes/no words', '"answer": "no"', 'answer: "no" (YAML 1.1 reads a bare no as false)'],
      ['Text with line breaks', '"note": "line 1\\nline 2"', 'note: |- followed by the lines'],
      ['null, true, false', '"ok": true', 'ok: true'],
      ['Empty object or array', '"tags": []', 'tags: []'],
    ],
  },
  sections: [
    {
      title: 'YAML that reads back as the same data',
      body: [
        {
          text: 'YAML guesses types from bare text: yes, on and n can become true or false, 1.0 a number, 2024-01-15 a date and ~ null. Every string that could be misread is quoted, for YAML 1.2 readers and older 1.1 ones such as PyYAML. Numbers keep every digit as written (98.00 stays 98.00). Check your JSON first with the ',
        },
        { text: '', link: { label: 'JSON Validator', path: '/json-validator' }, after: '.' },
      ],
    },
  ],
  faqTitle: 'Questions about converting JSON to YAML',
  faqs: [
    {
      q: 'Is JSON valid YAML?',
      a: 'Almost always: YAML 1.2 is a superset of JSON. But block-style YAML, with indentation instead of braces and quotes, is what people expect in configuration files, and that is what this tool writes.',
    },
    {
      q: 'Why are some values in quotes?',
      a: 'Because YAML would otherwise read them as a different type. "yes", "off", "1.0", "0777" and "2024-01-15" are text in your JSON, so they are quoted to stay text. Everything else is left bare.',
    },
    {
      q: 'Which indentation should I use for Kubernetes or Docker Compose?',
      a: 'Both accept any consistent indentation. Kubernetes examples usually use 2 spaces with lists aligned with their key; choose “Aligned with key” to match.',
    },
    {
      q: 'Are big numbers kept exactly?',
      a: 'Yes. Numbers are written with exactly the digits in your JSON, including long IDs and trailing zeros. Some YAML readers store very long integers as floating-point numbers, which the tool notes when it happens.',
    },
    {
      q: 'Can it convert YAML back to JSON?',
      a: 'Not yet. This page converts JSON to YAML.',
    },
    {
      q: 'Is my JSON uploaded?',
      a: 'No. The conversion runs in your browser and your data is never sent or stored.',
    },
  ],
  related: [
    { label: 'JSON to XML', path: '/json-to-xml' },
    { label: 'JSON to CSV', path: '/json-to-csv' },
    { label: 'JSON Formatter', path: '/json-formatter' },
    { label: 'JSON Validator', path: '/json-validator' },
  ],
};

export const JSON_TO_YAML_SAMPLE = `{
  "apiVersion": "apps/v1",
  "kind": "Deployment",
  "metadata": { "name": "orders-api", "labels": { "app": "orders" } },
  "spec": {
    "replicas": 3,
    "template": {
      "spec": {
        "containers": [
          {
            "name": "web",
            "image": "example/orders:1.0",
            "ports": [{ "containerPort": 8080 }],
            "env": [
              { "name": "FEATURE_FLAG", "value": "on" },
              { "name": "VERSION", "value": "1.10" },
              { "name": "RELEASED", "value": "2024-05-01" }
            ]
          }
        ]
      }
    }
  },
  "notes": "Deployed by CI.\\nRoll back with: kubectl rollout undo"
}`;
