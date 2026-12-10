import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { UPLOAD_DIR } from '../config/env.js';
import AppError from '../utils/AppError.js';

// Resolve and normalize absolute storage root directory
const storageRoot = path.resolve(UPLOAD_DIR);

// Ensure storage root directory exists
if (!fs.existsSync(storageRoot)) {
  fs.mkdirSync(storageRoot, { recursive: true });
}

const PATH_TRAVERSAL_ERROR = 'Access denied: Invalid file path or path traversal detected.';

/**
 * Checks whether a resolved filesystem path resides strictly inside storageRoot.
 * @param {string} resolvedPath - Absolute resolved path
 * @returns {boolean}
 */
const isInsideStorageRoot = (resolvedPath) => {
  const rootPrefix = storageRoot.endsWith(path.sep) ? storageRoot : `${storageRoot}${path.sep}`;
  if (process.platform === 'win32') {
    return resolvedPath.toLowerCase().startsWith(rootPrefix.toLowerCase());
  }
  return resolvedPath.startsWith(rootPrefix);
};

/**
 * Validates that a file path resides strictly inside the authorized storage directory.
 * Normalizes cross-platform separators and legacy absolute paths saved on another OS,
 * while strictly defending against directory traversal attacks (e.g. ../../).
 * @param {string} targetPath - File path to inspect
 * @returns {string} Fully resolved safe path inside storageRoot
 */
const assertInsideStorageRoot = (targetPath) => {
  if (!targetPath || typeof targetPath !== 'string' || targetPath.includes('\0')) {
    throw new AppError(PATH_TRAVERSAL_ERROR, 403);
  }

  const normalized = targetPath.replace(/\\/g, '/').trim();
  if (!normalized || /(^|\/)\.\.(\/|$)/.test(normalized)) {
    throw new AppError(PATH_TRAVERSAL_ERROR, 403);
  }

  const directResolved = path.resolve(targetPath);
  if (isInsideStorageRoot(directResolved)) {
    return directResolved;
  }

  const normalizedResolved = path.resolve(normalized);
  if (isInsideStorageRoot(normalizedResolved)) {
    return normalizedResolved;
  }

  let relativePart = '';
  const syllabiMarker = '/uploads/syllabi/';
  const markerIdx = normalized.lastIndexOf(syllabiMarker);

  if (markerIdx !== -1) {
    relativePart = normalized.slice(markerIdx + syllabiMarker.length);
  } else if (normalized.startsWith('uploads/syllabi/')) {
    relativePart = normalized.slice('uploads/syllabi/'.length);
  } else if (normalized.startsWith('uploads/')) {
    relativePart = normalized.slice('uploads/'.length);
  } else if (!/^([a-zA-Z]:\/|\/)/.test(normalized)) {
    relativePart = normalized;
  } else {
    throw new AppError(PATH_TRAVERSAL_ERROR, 403);
  }

  if (!relativePart || relativePart === '.') {
    throw new AppError(PATH_TRAVERSAL_ERROR, 403);
  }

  const resolved = path.resolve(storageRoot, relativePart);
  if (!isInsideStorageRoot(resolved)) {
    throw new AppError(PATH_TRAVERSAL_ERROR, 403);
  }

  return resolved;
};

/**
 * Converts a stored or resolved path into a portable forward-slash relative path
 * suitable for persisting across Windows and Linux deployments.
 * @param {string} targetPath - Stored or resolved file path
 * @returns {string} Portable relative storage path (e.g. uploads/syllabi/<filename>)
 */
export const toPortableStoragePath = (targetPath) => {
  const safePath = assertInsideStorageRoot(targetPath);
  const relativeFromRoot = path.relative(storageRoot, safePath).replace(/\\/g, '/');
  return path.posix.join('uploads', 'syllabi', relativeFromRoot);
};

/**
 * Saves a binary file buffer to disk with an unguessable UUID filename and SHA-256 hash.
 * @param {Buffer} buffer - File buffer
 * @param {string} originalFilename - Original client filename
 * @returns {Object} Stored file details including storagePath, filename, size, and checksum
 */
export const saveFile = (buffer, originalFilename = 'document.pdf') => {
  if (!Buffer.isBuffer(buffer)) {
    throw new AppError('Invalid file payload: Buffer is required.', 400);
  }

  const sanitizedOriginal = path.basename(originalFilename).replace(/[^a-zA-Z0-9._-]/g, '_');
  const uniqueFilename = `offering-${crypto.randomUUID()}-${Date.now()}.pdf`;
  const targetPath = path.join(storageRoot, uniqueFilename);

  // Write file to disk
  fs.writeFileSync(targetPath, buffer);

  // Calculate SHA-256 checksum for bit-level integrity verification
  const checksum = crypto.createHash('sha256').update(buffer).digest('hex');

  return {
    storagePath: path.posix.join('uploads', 'syllabi', uniqueFilename),
    filename: uniqueFilename,
    originalFilename: sanitizedOriginal,
    size: buffer.length,
    checksum
  };
};

/**
 * Safely removes a file from disk if it exists within the storage root.
 * @param {string} storagePath - Stored file path
 * @returns {boolean} True if deleted, false if file did not exist
 */
export const deleteFile = (storagePath) => {
  if (!storagePath) return false;

  const safePath = assertInsideStorageRoot(storagePath);

  if (fs.existsSync(safePath)) {
    fs.unlinkSync(safePath);
    return true;
  }

  return false;
};

/**
 * Validates path traversal defenses and confirms physical file presence on disk.
 * @param {string} storagePath - Stored file path
 * @returns {string} Fully resolved safe path for streaming
 */
export const getFilePath = (storagePath) => {
  if (!storagePath) {
    throw new AppError('Storage path is required.', 400);
  }

  const safePath = assertInsideStorageRoot(storagePath);

  if (!fs.existsSync(safePath)) {
    throw new AppError('Physical document file not found on server.', 404);
  }

  return safePath;
};

export default {
  saveFile,
  deleteFile,
  getFilePath,
  toPortableStoragePath,
  storageRoot
};
