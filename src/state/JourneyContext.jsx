import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { JourneyContext } from './context.js';
import { completeChapter, createDefaultProgress, creditsUnlocked, loadProgress, sanitizeProgress, saveProgress, STORAGE_KEY, withChapterSection, withReflection } from './progress.js';

function getStorage() {
  try { return window.localStorage; } catch { return null; }
}

export function JourneyProvider({ children }) {
  const [progress, setProgress] = useState(() => loadProgress(getStorage()));
  const [storageAvailable, setStorageAvailable] = useState(() => getStorage() !== null);
  const persistedSnapshot = useRef(null);
  useEffect(() => {
    const snapshot = JSON.stringify(progress);
    // A storage event already represents a persisted snapshot. Echoing it back
    // can overwrite a newer local update while two tabs finish rendering.
    if (snapshot === persistedSnapshot.current) return;
    const saved = saveProgress(getStorage(), progress);
    if (saved) persistedSnapshot.current = snapshot;
    // Report an actual failed write (private modes can expose storage but reject writes).
    queueMicrotask(() => setStorageAvailable(saved));
  }, [progress]);
  useEffect(() => {
    function receive(event) {
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      const fresh = loadProgress(getStorage());
      const snapshot = JSON.stringify(fresh);
      persistedSnapshot.current = snapshot;
      setProgress(previous => JSON.stringify(previous) === snapshot ? previous : fresh);
    }
    window.addEventListener('storage', receive);
    return () => window.removeEventListener('storage', receive);
  }, []);
  const setLanguage = useCallback(language => {
    if (language === 'en' || language === 'zh') setProgress(previous => ({ ...previous, language }));
  }, []);
  const visitChapter = useCallback(id => setProgress(previous => sanitizeProgress({ ...previous, lastVisitedLocation: id })), []);
  const saveChapterSection = useCallback((id, index) => {
    setProgress(previous => withChapterSection(previous, id, index));
  }, []);
  const saveHometownSection = useCallback(index => {
    saveChapterSection('my-hometown', index);
  }, [saveChapterSection]);
  const finishChapter = useCallback(id => setProgress(previous => completeChapter(previous, id)), []);
  const saveReflection = useCallback((id, text) => {
    setProgress(previous => withReflection(previous, id, text));
  }, []);
  const restoreProgress = useCallback(input => {
    setProgress(sanitizeProgress(input));
    try { sessionStorage.removeItem('bittersweet-journey:atlas-camera:v1'); } catch { /* Reading progress still restores. */ }
  }, []);
  const resetProgress = useCallback(() => {
    setProgress(previous => ({ ...createDefaultProgress(), language: previous.language }));
    try { sessionStorage.removeItem('bittersweet-journey:atlas-camera:v1'); } catch { /* Progress still resets without storage. */ }
  }, []);
  const value = useMemo(() => ({ ...progress, storageAvailable, setLanguage, visitChapter, saveChapterSection, saveHometownSection, finishChapter, saveReflection, restoreProgress, resetProgress, creditsUnlocked: creditsUnlocked(progress) }),
    [progress, storageAvailable, setLanguage, visitChapter, saveChapterSection, saveHometownSection, finishChapter, saveReflection, restoreProgress, resetProgress]);
  return <JourneyContext.Provider value={value}>{children}</JourneyContext.Provider>;
}
