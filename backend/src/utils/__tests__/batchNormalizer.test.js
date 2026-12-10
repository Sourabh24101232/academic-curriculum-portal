import assert from 'node:assert';
import {
  normalizeBatch,
  getBatchQueryVariants,
  getBatchQueryVariantsForList
} from '../batchNormalizer.js';
import { validateCoursePayload } from '../../middleware/validateCourse.js';

console.log('\n--- Running Batch Normalizer Unit Tests ---\n');

let passed = 0;
let failed = 0;

const test = (name, fn) => {
  try {
    fn();
    console.log(`  ✔ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✖ FAIL: ${name}`);
    console.error(err);
    failed++;
  }
};

test('normalizes hyphen without spaces (2026-2030 -> 2026 - 2030) and short end year (2025-29 -> 2025 - 2029)', () => {
  assert.strictEqual(normalizeBatch('2026-2030'), '2026 - 2030');
  assert.strictEqual(normalizeBatch('2025-2029'), '2025 - 2029');
  assert.strictEqual(normalizeBatch('2025-29'), '2025 - 2029');
  assert.strictEqual(normalizeBatch('2026 - 30'), '2026 - 2030');
});

test('normalizes asymmetric spacing, extra spaces, and unicode dashes', () => {
  assert.strictEqual(normalizeBatch(' 2026 -2030 '), '2026 - 2030');
  assert.strictEqual(normalizeBatch('2026- 2030'), '2026 - 2030');
  assert.strictEqual(normalizeBatch('2026  -  2030'), '2026 - 2030');
  assert.strictEqual(normalizeBatch('2026–2030'), '2026 - 2030');
  assert.strictEqual(normalizeBatch('2026 – 2030'), '2026 - 2030');
  assert.strictEqual(normalizeBatch('2026—2030'), '2026 - 2030');
});

test('preserves already-canonical batches', () => {
  assert.strictEqual(normalizeBatch('2024 - 2028'), '2024 - 2028');
  assert.strictEqual(normalizeBatch('2023 - 2027'), '2023 - 2027');
});

test('getBatchQueryVariants includes canonical and unspaced forms', () => {
  const variants = getBatchQueryVariants('2026 - 2030');
  assert.ok(variants.includes('2026 - 2030'));
  assert.ok(variants.includes('2026-2030'));
  assert.ok(variants.includes('2026–2030'));
  assert.deepStrictEqual(
    getBatchQueryVariants('2026-2030').sort(),
    variants.sort()
  );
});

test('getBatchQueryVariantsForList deduplicates across batch arrays', () => {
  const variants = getBatchQueryVariantsForList(['2026-2030', '2026 - 2030']);
  assert.strictEqual(variants.filter((v) => v === '2026 - 2030').length, 1);
  assert.strictEqual(variants.filter((v) => v === '2026-2030').length, 1);
});

test('validateCoursePayload normalizes req.body.batch', () => {
  const req = {
    body: {
      courseCode: 'CS101',
      courseName: 'Computer Programming',
      programme: 'BTech',
      batch: '2026-2030',
      branch: 'CSE',
      semester: 'Semester 1',
      courseType: 'CORE',
      lecture: 3,
      tutorial: 0,
      practical: 2,
      credits: 4,
      moduleWiseSyllabusText: 'Module 1: Basics',
      referenceBooksText: 'Text: C Programming'
    }
  };
  let nextErr = null;
  validateCoursePayload(req, {}, (err) => {
    nextErr = err || null;
  });
  assert.strictEqual(nextErr, null);
  assert.strictEqual(req.body.batch, '2026 - 2030');
});

console.log(`\nTest Run Summary: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
