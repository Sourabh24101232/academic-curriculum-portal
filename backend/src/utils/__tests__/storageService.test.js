import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import storageService from '../../services/storageService.js';

console.log('\n--- Running Storage Service Cross-Platform Path & Security Test Suite ---\n');

let passedTests = 0;
let failedTests = 0;

const runTest = (description, fn) => {
  try {
    fn();
    console.log(`  ✔ PASS: ${description}`);
    passedTests++;
  } catch (err) {
    console.error(`  ✖ FAIL: ${description}`);
    console.error(err);
    failedTests++;
  }
};

const samplePdf = Buffer.from('%PDF-1.4\n1 0 obj\n<< /Title (Test Syllabus) >>\nendobj\ntrailer\n<< >>\n%%EOF');
let savedInfo = null;

try {
  runTest('saveFile stores PDF inside storageRoot and returns portable forward-slash storagePath', () => {
    savedInfo = storageService.saveFile(samplePdf, 'CS301 Syllabus.pdf');
    assert.ok(savedInfo.storagePath.startsWith('uploads/syllabi/'), `Expected uploads/syllabi/ prefix, got: ${savedInfo.storagePath}`);
    assert.strictEqual(savedInfo.storagePath.includes('\\'), false, 'storagePath must use forward slashes only');
    assert.strictEqual(savedInfo.filename, path.posix.basename(savedInfo.storagePath));
    assert.ok(fs.existsSync(path.join(storageService.storageRoot, savedInfo.filename)));
  });

  runTest('getFilePath resolves portable forward-slash relative path', () => {
    const resolved = storageService.getFilePath(savedInfo.storagePath);
    assert.strictEqual(resolved, path.join(storageService.storageRoot, savedInfo.filename));
  });

  runTest('getFilePath normalizes Windows backslash relative paths (uploads\\syllabi\\...)', () => {
    const windowsRel = `uploads\\syllabi\\${savedInfo.filename}`;
    const resolved = storageService.getFilePath(windowsRel);
    assert.strictEqual(resolved, path.join(storageService.storageRoot, savedInfo.filename));
  });

  runTest('getFilePath resolves legacy Windows absolute paths stored in DB', () => {
    const legacyWinAbs = `C:\\Users\\soura\\OneDrive\\Desktop\\Projects\\Academic Curriculum Portal\\backend\\uploads\\syllabi\\${savedInfo.filename}`;
    const resolved = storageService.getFilePath(legacyWinAbs);
    assert.strictEqual(resolved, path.join(storageService.storageRoot, savedInfo.filename));
  });

  runTest('getFilePath resolves legacy Linux absolute paths stored in DB', () => {
    const legacyLinuxAbs = `/opt/render/project/src/backend/uploads/syllabi/${savedInfo.filename}`;
    const resolved = storageService.getFilePath(legacyLinuxAbs);
    assert.strictEqual(resolved, path.join(storageService.storageRoot, savedInfo.filename));
  });

  runTest('toPortableStoragePath converts legacy Windows paths to uploads/syllabi/<filename>', () => {
    const legacyWinAbs = `C:\\Users\\soura\\Projects\\backend\\uploads\\syllabi\\${savedInfo.filename}`;
    const portable = storageService.toPortableStoragePath(legacyWinAbs);
    assert.strictEqual(portable, `uploads/syllabi/${savedInfo.filename}`);
  });

  runTest('getFilePath blocks POSIX and Windows path traversal attempts with HTTP 403', () => {
    const maliciousPaths = [
      '../../etc/passwd',
      '..\\..\\Windows\\win.ini',
      '/etc/passwd',
      'C:\\Windows\\System32\\cmd.exe',
      'C:\\Users\\soura\\backend\\uploads\\syllabi\\..\\..\\secret.pdf',
      'uploads/syllabi/../../secret.pdf',
      '../syllabi-evil/hack.pdf',
      'uploads/syllabi/foo.pdf\0.png'
    ];

    for (const badPath of maliciousPaths) {
      assert.throws(
        () => storageService.getFilePath(badPath),
        (err) => err.statusCode === 403 && /path traversal detected/i.test(err.message),
        `Expected 403 path traversal error for: ${badPath}`
      );
    }
  });

  runTest('getFilePath throws 404 when a valid path inside storageRoot does not exist on disk', () => {
    assert.throws(
      () => storageService.getFilePath('uploads/syllabi/non-existent-file-12345.pdf'),
      (err) => err.statusCode === 404 && /not found on server/i.test(err.message)
    );
  });

  runTest('deleteFile removes the stored file using normalized path', () => {
    const deleted = storageService.deleteFile(`uploads\\syllabi\\${savedInfo.filename}`);
    assert.strictEqual(deleted, true);
    assert.strictEqual(fs.existsSync(path.join(storageService.storageRoot, savedInfo.filename)), false);
  });
} finally {
  if (savedInfo) {
    const absPath = path.join(storageService.storageRoot, savedInfo.filename);
    if (fs.existsSync(absPath)) {
      fs.unlinkSync(absPath);
    }
  }
  console.log(`\nTest results: ${passedTests} passed, ${failedTests} failed.`);
  if (failedTests > 0) {
    process.exit(1);
  }
}
