import assert from 'node:assert';
import * as XLSX from 'xlsx';
import {
  parseAndValidateExcelBuffer,
  commitBulkImport
} from '../../services/excelService.js';

console.log('\n--- Running Excel Bulk Import Unit Tests (Mocked Prisma) ---\n');

let passed = 0;
let failed = 0;

const runTest = async (name, fn) => {
  try {
    await fn();
    console.log(`  ✔ PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`  ✖ FAIL: ${name}`);
    console.error(err);
    failed++;
  }
};

const buildWorkbookBuffer = (rows) => {
  const wb = XLSX.utils.book_new();
  const headers = [
    'course_code',
    'course_name',
    'programme',
    'batch',
    'branch',
    'semester',
    'course_type',
    'lecture',
    'tutorial',
    'practical',
    'credits',
    'module_wise_syllabus',
    'reference_books'
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'Bulk');
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
};

await runTest('parseAndValidateExcelBuffer detects duplicates across short batch (2025-29), casing, and spacing', async () => {
  const mockPrisma = {
    courseOffering: {
      findMany: async () => [
        {
          id: 'existing-ma101',
          courseCode: 'MA101',
          programme: 'BTech',
          batch: '2025 - 2029',
          branch: 'CSE',
          semester: 'Semester 1'
        }
      ]
    }
  };

  const buffer = buildWorkbookBuffer([
    [
      ' ma101 ',
      'Engineering Mathematics-I',
      'btech',
      '2025-29, 2026-30',
      'CSE, ECE, MAE',
      'Semester 1',
      'CORE',
      3,
      1,
      0,
      4,
      'Module 1: Calculus (10)',
      'Text: Kreyszig'
    ],
    [
      'CS101',
      'Computer Programming',
      'BTech',
      '2025-29',
      'CSE',
      'Semester 1',
      'CORE',
      3,
      0,
      2,
      4,
      'Module 1: C Basics (10)',
      'Text: Kernighan & Ritchie'
    ]
  ]);

  const report = await parseAndValidateExcelBuffer(buffer, mockPrisma);
  assert.strictEqual(report.totalRows, 2);
  assert.strictEqual(report.validRowsCount, 2);
  assert.strictEqual(report.duplicateRowsCount, 1);
  assert.strictEqual(report.rows[0].isDuplicate, true);
  assert.strictEqual(report.rows[0].existingCourseId, 'existing-ma101');
  assert.strictEqual(report.rows[0].batch, '2025 - 2029, 2026 - 2030');
  assert.strictEqual(report.rows[1].isDuplicate, false);
});

await runTest('commitBulkImport passes extended transaction timeout and batches 60+ rows via createMany', async () => {
  let capturedTxOptions = null;
  let createManyCalls = 0;
  let createdTotal = 0;

  const mockPrisma = {
    $transaction: async (fn, options) => {
      capturedTxOptions = options;
      const tx = {
        courseOffering: {
          findMany: async () => [],
          createMany: async ({ data }) => {
            createManyCalls++;
            createdTotal += data.length;
            return { count: data.length };
          },
          updateMany: async () => ({ count: 0 })
        }
      };
      return fn(tx);
    }
  };

  const rows = Array.from({ length: 60 }, (_, idx) => ({
    courseCode: `CS${200 + idx}`,
    courseName: `Course ${idx + 1}`,
    programme: 'BTech',
    batches: ['2025 - 2029', '2026 - 2030'],
    branches: ['CSE', 'ECE', 'MAE'],
    semesters: ['Semester 1'],
    courseType: 'CORE',
    lecture: 3,
    tutorial: 0,
    practical: 0,
    credits: 3,
    moduleWiseSyllabusText: 'Module 1: Intro',
    referenceBooksText: 'Text: Standard',
    status: 'VALID',
    errors: []
  }));

  const result = await commitBulkImport(
    { rows, duplicateAction: 'SKIP', importStrategy: 'IMPORT_VALID_ONLY' },
    mockPrisma
  );

  assert.ok(capturedTxOptions, 'Transaction options must be passed');
  assert.ok(capturedTxOptions.timeout >= 30000, `Expected timeout >= 30000, got ${capturedTxOptions.timeout}`);
  assert.ok(capturedTxOptions.maxWait >= 10000, `Expected maxWait >= 10000, got ${capturedTxOptions.maxWait}`);
  assert.strictEqual(result.importedCount, 360); // 60 * 2 batches * 3 branches
  assert.strictEqual(createdTotal, 360);
  assert.strictEqual(createManyCalls, 2); // 200 + 160 chunked
});

await runTest('commitBulkImport handles UPDATE with normalized keys and updateMany + createMany', async () => {
  let updatedBatches = [];
  let createdData = [];

  const mockPrisma = {
    $transaction: async (fn) => {
      const tx = {
        courseOffering: {
          findMany: async () => [
            {
              id: 'id-1',
              courseCode: 'MA101',
              programme: 'BTech',
              batch: '2025-29',
              branch: 'CSE',
              semester: 'Semester 1'
            }
          ],
          updateMany: async ({ where, data }) => {
            updatedBatches.push({ ids: where.id.in, batch: data.batch });
            return { count: where.id.in.length };
          },
          createMany: async ({ data }) => {
            createdData.push(...data);
            return { count: data.length };
          }
        }
      };
      return fn(tx);
    }
  };

  const result = await commitBulkImport(
    {
      rows: [
        {
          courseCode: 'ma101',
          courseName: 'Engineering Mathematics-I',
          programme: 'BTech',
          batch: '2025 - 2029',
          branch: 'CSE, ECE',
          semester: 'Semester 1',
          courseType: 'CORE',
          lecture: 3,
          tutorial: 1,
          practical: 0,
          credits: 4,
          moduleWiseSyllabusText: 'Module 1: Calculus',
          referenceBooksText: 'Text: Kreyszig',
          status: 'VALID',
          errors: []
        }
      ],
      duplicateAction: 'UPDATE',
      importStrategy: 'IMPORT_VALID_ONLY'
    },
    mockPrisma
  );

  assert.strictEqual(result.updatedCount, 1);
  assert.strictEqual(result.importedCount, 1); // ECE created, CSE updated
  assert.deepStrictEqual(updatedBatches, [{ ids: ['id-1'], batch: '2025 - 2029' }]);
  assert.strictEqual(createdData.length, 1);
  assert.strictEqual(createdData[0].branch, 'ECE');
});

console.log(`\nTest Run Summary: ${passed} passed, ${failed} failed.\n`);
if (failed > 0) process.exit(1);
