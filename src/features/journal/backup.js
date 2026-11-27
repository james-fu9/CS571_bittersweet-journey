import { chapters } from '../../data/chapters.js';
import { MAX_REFLECTION_LENGTH, sanitizeProgress } from '../../state/progress.js';

export const MAX_BACKUP_BYTES = 256 * 1024;
const format = 'bittersweet-journey-backup';
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function createBackup(progress, date = new Date()) {
  return JSON.stringify({ format, version: 1, createdAt: date.toISOString(), progress: sanitizeProgress(progress) }, null, 2);
}

/** Imports are strict: an unrelated or damaged file must never erase a journey. */
export function parseBackup(text) {
  if (typeof text !== 'string' || new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) throw new Error('size');
  let backup;
  try { backup = JSON.parse(text); } catch { throw new Error('invalid'); }
  if (!isObject(backup) || backup.format !== format || backup.version !== 1) throw new Error('invalid');
  const progress = backup.progress;
  const ids = chapters.map(chapter => chapter.id);
  if (!isObject(progress) || progress.version !== 1 || !['en', 'zh'].includes(progress.language)
    || typeof progress.onboardingComplete !== 'boolean'
    || !Array.isArray(progress.completedChapterIds)
    || progress.completedChapterIds.some(id => !ids.includes(id))
    || new Set(progress.completedChapterIds).size !== progress.completedChapterIds.length
    || (progress.onboardingComplete && !progress.completedChapterIds.includes('my-hometown'))
    || (progress.lastVisitedLocation !== null && !ids.includes(progress.lastVisitedLocation))
    || !isObject(progress.chapterReading)
    || Object.keys(progress.chapterReading).some(id => !ids.includes(id))) throw new Error('invalid');
  for (const chapter of chapters) {
    const reading = progress.chapterReading[chapter.id];
    const validSection = value => Number.isInteger(value) && value >= 0 && value < chapter.sectionCount;
    if (!isObject(reading) || (reading.section !== null && !validSection(reading.section))
      || !Array.isArray(reading.visitedSections) || reading.visitedSections.some(value => !validSection(value))
      || new Set(reading.visitedSections).size !== reading.visitedSections.length) throw new Error('invalid');
  }
  if (progress.reflections !== undefined) {
    if (!isObject(progress.reflections) || Object.keys(progress.reflections).some(id => !ids.includes(id))) throw new Error('invalid');
    for (const value of Object.values(progress.reflections)) {
      if (typeof value !== 'string' || value.length > MAX_REFLECTION_LENGTH) throw new Error('invalid');
    }
  }
  return sanitizeProgress(progress);
}
