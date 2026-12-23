import data from './manuals.json' with { type: 'json' };

for (const manual of Object.values(data)) {
  Object.freeze(manual.pages);
  Object.freeze(manual.metrics);
  Object.freeze(manual);
}
export const manuals = Object.freeze(data);
