import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { chapters, getChapter } from '../../data/chapters.js';
import { useJourney } from '../../state/useJourney.js';
import { MAX_REFLECTION_LENGTH } from '../../state/progress.js';
import { createBackup, MAX_BACKUP_BYTES, parseBackup } from './backup.js';
import './journal.css';

export default function JournalPage() {
  const journey = useJourney();
  const { language, reflections, saveReflection, restoreProgress, storageAvailable } = journey;
  const zh = language === 'zh';
  const [chapterId, setChapterId] = useState(() => journey.lastVisitedLocation || 'my-hometown');
  const [pending, setPending] = useState(null);
  const [feedback, setFeedback] = useState('');
  const dialog = useRef(null);
  const chapter = getChapter(chapterId);
  const note = reflections[chapterId];
  useEffect(() => {
    if (pending) dialog.current.showModal();
  }, [pending]);

  function downloadBackup() {
    const url = URL.createObjectURL(new Blob([createBackup(journey)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `bittersweet-journey-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function chooseBackup(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setFeedback('');
    try {
      if (file.size > MAX_BACKUP_BYTES) throw new Error('size');
      setPending(parseBackup(await file.text()));
    } catch (error) {
      setFeedback(error.message === 'size' ? 'size' : 'invalid');
    }
  }

  function cancelRestore() {
    dialog.current.close();
    setPending(null);
  }

  function confirmRestore() {
    restoreProgress(pending);
    cancelRestore();
    setFeedback('restored');
  }

  const messages = {
    size: zh ? '文件过大。请选择小于 256 KB 的旅程备份。现有旅程未更改。' : 'This file is too large. Choose a journey backup under 256 KB. Your journey has not changed.',
    invalid: zh ? '无法读取这份备份。请选择本网站导出的有效 JSON 备份。现有旅程未更改。' : 'This backup could not be read. Choose a valid JSON backup exported from this website. Your journey has not changed.',
    restored: zh ? '备份已恢复。' : 'Backup restored.',
  };

  return <section className="page-sheet journal-page">
    <p className="eyebrow">{zh ? '把风景留在自己的文字里' : 'A place for your own words'}</p>
    <h1>{zh ? '阅读手记' : 'Reading journal'}</h1>
    <p>{zh ? '选择一个章节，记下让你停留的画面、问题或想法。' : 'Choose a chapter and keep a thought, a question, or an image that stayed with you.'}</p>
    <div className="journal-editor">
      <label htmlFor="journal-chapter">{zh ? '选择章节' : 'Choose a chapter'}</label>
      <select id="journal-chapter" value={chapterId} onChange={event => setChapterId(event.target.value)}>
        {chapters.map(entry => <option key={entry.id} value={entry.id}>{entry.title[language]}</option>)}
      </select>
      <label htmlFor="journal-reflection">{zh ? '我的读后感' : 'My reflection'}</label>
      <textarea id="journal-reflection" value={note} maxLength={MAX_REFLECTION_LENGTH}
        placeholder={zh ? '这处风景让你想到了什么？' : 'What does this place make you think about?'}
        aria-describedby="journal-storage journal-count" onChange={event => saveReflection(chapterId, event.target.value)} />
      <div className="journal-editor-status">
        <p id="journal-storage">{storageAvailable
          ? (zh ? '自动保存在此浏览器中，不会发送到服务器。' : 'Changes save automatically in this browser. Notes are not sent to a server.')
          : (zh ? '此浏览器无法保存。离开前请下载备份，保留你的手记。' : 'This browser cannot save changes. Download a backup before leaving to keep your notes.')}</p>
        <span id="journal-count">{note.length} / {MAX_REFLECTION_LENGTH}</span>
      </div>
      <Link to={`/read/${chapter.folder}`}>{zh ? `阅读《${chapter.title.zh}》` : `Read ${chapter.title.en}`} →</Link>
    </div>
    <section className="journal-backup" aria-labelledby="backup-heading">
      <h2 id="backup-heading">{zh ? '带走你的旅程' : 'Take your journey with you'}</h2>
      <p>{zh ? '下载阅读位置、图章和手记的备份。你可以在另一台设备打开本站，再恢复这份备份。请妥善保管，其中包含你的私人手记。' : 'Download your reading places, seals, and notes. Open this website on another device and restore the backup there. Keep the file private: it includes your personal notes.'}</p>
      <button type="button" className="primary-button" onClick={downloadBackup}>{zh ? '下载备份' : 'Download backup'}</button>
      <label htmlFor="journey-backup-file">{zh ? '恢复备份（JSON）' : 'Restore a backup (JSON)'}</label>
      <input type="file" id="journey-backup-file" accept=".json,application/json" onChange={chooseBackup} />
      <p className="journal-feedback" role="status">{feedback ? messages[feedback] : ''}</p>
    </section>
    <dialog ref={dialog} className="reset-dialog" aria-labelledby="restore-heading" onCancel={() => setPending(null)}>
      <h2 id="restore-heading">{zh ? '恢复这份旅程备份？' : 'Restore this journey backup?'}</h2>
      <p>{zh ? '这会替换此浏览器的阅读位置、图章、手记和语言设置。你可以先取消，下载当前旅程的备份。' : 'This replaces the reading places, seals, notes, and language setting in this browser. You can cancel and download your current journey first.'}</p>
      {pending && <p>{zh ? `备份包含 ${pending.completedChapterIds.length} 枚图章、${Object.values(pending.reflections).filter(text => text.trim()).length} 篇手记。` : `Seals: ${pending.completedChapterIds.length} · Notes: ${Object.values(pending.reflections).filter(text => text.trim()).length}`}</p>}
      <div className="button-row"><button type="button" autoFocus className="quiet-button" onClick={cancelRestore}>{zh ? '取消' : 'Cancel'}</button><button type="button" className="primary-button" onClick={confirmRestore}>{zh ? '替换并恢复' : 'Replace and restore'}</button></div>
    </dialog>
  </section>;
}
