import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';

function htmlText(html) {
  // shortcut: extend this named-entity map if the source adds others; unknown names fail.
  const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
  return html
    .replace(/<br\s*\/?>|<\/(?:p|div|li)\s*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(#x[\da-f]+|#\d+|[a-z][a-z\d]*);/gi, (entity, name) => {
      if (name.startsWith('#')) {
        const hex = /^#x/i.test(name);
        return String.fromCodePoint(Number.parseInt(name.slice(hex ? 2 : 1), hex ? 16 : 10));
      }
      assert.ok(Object.hasOwn(entities, name), `Unknown HTML entity: ${entity}`);
      return entities[name];
    })
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\|/g, '\\|');
}

function readRows(html, cellTag, label) {
  const rows = [...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)];
  assert.equal(rows.length, (html.match(/<tr\b/gi) ?? []).length, `${label}: unclosed row`);
  assert.equal(rows.length, (html.match(/<\/tr\s*>/gi) ?? []).length, `${label}: unmatched closing row`);
  return rows.map((row, index) => {
    const cells = [...row[1].matchAll(new RegExp(`<${cellTag}\\b[^>]*>([\\s\\S]*?)<\\/${cellTag}\\s*>`, 'gi'))];
    const context = `${label}, row ${index + 1}`;
    assert.equal(cells.length, (row[1].match(/<t[dh]\b/gi) ?? []).length, `${context}: malformed cells`);
    assert.equal(cells.length, (row[1].match(/<\/t[dh]\s*>/gi) ?? []).length, `${context}: unmatched closing cell`);
    return cells.map((cell) => htmlText(cell[1]));
  });
}

function parseTable(name, html) {
  assert.equal((html.match(/<table\b/gi) ?? []).length, 1, `${name}: nested/multiple tables`);
  assert.equal((html.match(/<\/table\s*>/gi) ?? []).length, 1, `${name}: unmatched table ending`);
  const heads = [...html.matchAll(/<thead\b[^>]*>([\s\S]*?)<\/thead\s*>/gi)];
  const bodies = [...html.matchAll(/<tbody\b[^>]*>([\s\S]*?)<\/tbody\s*>/gi)];
  assert.equal(heads.length, 1, `${name}: expected one thead`);
  assert.equal(bodies.length, 1, `${name}: expected one tbody`);

  const spans = html.match(/<[^>]*\b(?:rowspan|colspan)\s*=[^>]*>/gi) ?? [];
  const descriptionTag = heads[0][1].match(/<th\b[^>]*>/i)?.[0];
  assert.deepEqual(spans, [descriptionTag], `${name}: unexpected rowspan/colspan: ${spans.join(', ')}`);
  assert.match(descriptionTag, /\bcolspan\s*=\s*(?:"7"|'7'|7(?=\s|>))/i, `${name}: description must span 7 columns`);
  assert.doesNotMatch(descriptionTag, /\browspan\s*=/i, `${name}: unexpected rowspan`);

  const headers = readRows(heads[0][1], 'th', `${name} thead`);
  assert.equal(headers.length, 2, `${name}: expected two header rows`);
  assert.equal(headers[0].length, 1, `${name}: expected one description cell`);
  assert.match(headers[0][0], /^Mô tả:/, `${name}: missing description`);
  assert.deepEqual(headers[1], ['Thuộc tính', 'Kiểu dữ liệu', 'K', 'U', 'M', 'F', 'Diễn giải'], `${name}: unexpected columns`);

  const rows = readRows(bodies[0][1], 'td', `${name} tbody`);
  for (const [index, row] of rows.entries()) {
    assert.equal(row.length, 7, `${name}, tbody row ${index + 1}: expected 7 cells, got ${row.length}`);
  }
  return { description: headers[0][0], rows };
}

function readNotes(block) {
  const ending = block.match(/<\/table\s*>/i);
  assert.ok(ending, 'Missing table ending before notes');
  const notes = block.slice(ending.index + ending[0].length).trim()
    .split(/\n[ \t]*\n/)
    .map((paragraph) => paragraph.trim().replace(/[ \t]*\n[ \t]*/g, ' '))
    .filter(Boolean);
  for (const note of notes) assert.doesNotMatch(note, /<(?:\/?[a-z]|!)[^>]*>/i, 'HTML remains in notes');
  return notes;
}

assert.equal(
  htmlText('<strong>A</strong>\n <code>B|C</code><br>&amp; &lt; &#62; &#x1F600; &quot; &apos; &nbsp;'),
  'A B\\|C & < > 😀 " \'',
);
assert.equal(htmlText('&amp;lt;'), '&lt;');
assert.throws(() => htmlText('&unknown;'), /entity/i);

const fixture = `<table><colgroup><col></colgroup><thead>
<tr><th colspan="7"><strong>Mô tả</strong>: Một\n bảng &amp; thử.</th></tr>
<tr><th>Thuộc tính</th><th>Kiểu dữ liệu</th><th>K</th><th>U</th><th>M</th><th>F</th><th>Diễn giải</th></tr>
</thead><tbody><tr><td><code>id</code></td><td>INT</td><td>x</td><td></td><td>x</td><td></td><td>Hai\n dòng | &amp; &#65;</td></tr></tbody></table>`;
assert.deepEqual(parseTable('TEST', fixture), {
  description: 'Mô tả: Một bảng & thử.',
  rows: [['id', 'INT', 'x', '', 'x', '', 'Hai dòng \\| & A']],
});
assert.throws(() => parseTable('TEST', fixture.replace('<td>INT</td>', '')), /7 cells/);
assert.throws(() => parseTable('TEST', fixture.replace('<td>INT</td>', '<td colspan="2">INT</td>')), /span/i);
assert.throws(() => parseTable('TEST', fixture.replace('<td>INT</td>', '<td rowspan="2">INT</td>')), /span/i);
assert.throws(() => parseTable('TEST', fixture.replace('<td>INT</td>', '<td><table></table></td>')), /nested/i);
assert.deepEqual(readNotes(`${fixture}\n\nRàng buộc bổ sung: Giữ nguyên\n nội dung.\n\nGhi chú khác: A | B & C.\n`), [
  'Ràng buộc bổ sung: Giữ nguyên nội dung.',
  'Ghi chú khác: A | B & C.',
]);
assert.deepEqual(readNotes(fixture), []);
assert.throws(() => readNotes(`${fixture}\n<p>Ghi chú</p>`), /HTML/);
assert.throws(() => readNotes(`${fixture}\n<!-- Ghi chú nội bộ -->`), /HTML/);
assert.throws(() => readNotes(`${fixture}\n<!DOCTYPE html>`), /HTML/);

const sourceUrl = new URL('../docs/SPEC_LUAN_VAN.md', import.meta.url);
const outputUrl = new URL('../docs/SCHEMA_20_BANG.md', import.meta.url);
const source = readFileSync(sourceUrl, 'utf8').replace(/\r\n/g, '\n');
const startHeading = '### **3.1.3 Mô hình dữ liệu mức vật lý**';
const endHeading = '## **3.2 MÔ HÌNH XỬ LÝ**';
const start = source.indexOf(startHeading);
const end = source.indexOf(endHeading, start);
assert.ok(start >= 0 && end > start, 'Missing physical-schema section boundaries');
const section = source.slice(start + startHeading.length, end);
const headings = [...section.matchAll(/^#### \*\*Bảng ([A-Z0-9_]+)\*\*[ \t]*$/gm)];
assert.equal(headings.length, 20, 'Expected exactly 20 table headings');
assert.equal(new Set(headings.map((heading) => heading[1])).size, 20, 'Duplicate table names');
assert.equal((section.match(/<table\b/gi) ?? []).length, 20, 'Nested, missing or extra tables');

const intro = section.slice(0, headings[0].index).trim();
assert.ok(intro, 'Missing introductory paragraph');
const parts = [
  '<!-- File sinh tự động từ docs/SPEC_LUAN_VAN.md mục 3.1.3 bằng scripts/extract-schema.mjs — không sửa tay. -->',
  '# Mô hình dữ liệu vật lý — 20 bảng',
  intro,
];
const tables = headings.map((heading, index) => {
  const name = heading[1];
  const block = section.slice(heading.index + heading[0].length, headings[index + 1]?.index ?? section.length);
  const table = parseTable(name, block);
  const markdown = [
    '| Thuộc tính | Kiểu | K | U | M | F | Diễn giải |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...table.rows.map((row) => `| ${row.join(' | ')} |`),
  ].join('\n');
  const outputRows = markdown.split('\n').slice(2);
  const sourceBody = block.match(/<tbody\b[^>]*>([\s\S]*?)<\/tbody\s*>/i)[1];
  const sourceRows = (sourceBody.match(/<tr\b/gi) ?? []).length;
  assert.equal(outputRows.length, sourceRows, `${name}: output/source row count mismatch`);
  for (const row of outputRows) {
    assert.equal((row.match(/(?<!\\)\|/g) ?? []).length, 8, `${name}: Markdown row is not 7 columns wide`);
  }
  parts.push(`## ${name}`, table.description, markdown, ...readNotes(block));
  return { name, rowCount: sourceRows };
});

const output = `${parts.join('\n\n')}\n`;
assert.equal((output.match(/^## /gm) ?? []).length, 20, 'Expected exactly 20 output tables');
assert.doesNotMatch(output.slice(parts[0].length), /<(?:\/?[a-z]|!)[^>]*>/i, 'HTML remains in output');
assert.equal((output.match(/^Ràng buộc bổ sung:/gm) ?? []).length,
  (section.match(/^Ràng buộc bổ sung:/gm) ?? []).length, 'Missing supplementary constraints');
writeFileSync(outputUrl, output, 'utf8');
assert.equal(readFileSync(outputUrl, 'utf8'), output, 'Written output differs from generated content');
for (const { name, rowCount } of tables) console.log(`${name}: 7 columns (${rowCount} rows; source = output)`);
console.log('Verified: 20 tables; all self-checks passed.');
console.log('Structure: nested tables = 0; rowspan = 0; non-7-wide data rows = 0.');
console.log('colspan: 20 occurrences, all expected description headers <th colspan="7">.');
console.log('Wrote docs/SCHEMA_20_BANG.md');
