import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FileCheck2, FileUp } from 'lucide-react';
import Button from '../components/common/Button.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import ErrorBanner from '../components/common/ErrorBanner.jsx';
import Loader from '../components/common/Loader.jsx';
import PageFrame from '../components/layout/PageFrame.jsx';
import { useInterview } from '../context/InterviewContext.jsx';
import { useNotes } from '../context/NotesContext.jsx';
import { usePreferences } from '../context/PreferencesContext.jsx';
import { useBookTheme } from '../context/BookThemeContext.jsx';
import { createNote, prepareFile } from '../api/notes.js';

const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
const SUPPORTED_UPLOAD = /\.(pdf|docx|txt|md|png|jpe?g|webp|gif)$/i;

function getCreatedNoteId(response) {
  const data = response?.data ?? response;
  const id = data?.note?.id
    ?? data?.note?._id
    ?? data?.noteId
    ?? data?.note_id
    ?? data?.id
    ?? data?._id;
  return id === undefined || id === null ? null : String(id);
}

const interviewStyles = [
  { value: 'friendly_coach', label: 'Friendly Coach' },
  { value: 'standard', label: 'Standard' },
  { value: 'strict', label: 'Strict' },
  { value: 'rapidfire', label: 'Rapidfire' },
];

function getTopics(note) {
  const topics = note?.topics ?? note?.topicList ?? note?.topic_titles ?? [];
  return Array.isArray(topics)
    ? topics.map((topic, index) => (
      typeof topic === 'string'
        ? { id: '', title: topic, key: `${index}-${topic}` }
        : {
          id: topic?.id ?? topic?._id ?? '',
          title: topic?.title ?? topic?.name ?? `Topic ${index + 1}`,
          key: String(topic?.id ?? topic?._id ?? `${index}-${topic?.title ?? topic?.name}`),
        }
    ))
    : [];
}

export default function SetupPage() {
  const { notes, loading: notesLoading, error: notesError, refreshNotes } = useNotes();
  const { startInterview, loading: starting, clearInterview } = useInterview();
  const { preferences } = usePreferences();
  const { bookId } = useBookTheme();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const formRef = useRef(null);
  const fileInputRef = useRef(null);
  const [noteSetId, setNoteSetId] = useState(searchParams.get('noteId') || '');
  const [topicId, setTopicId] = useState(searchParams.get('topicId') || '');
  const [style, setStyle] = useState(preferences.interviewStyle);
  const [role, setRole] = useState(searchParams.get('role') || 'Software Engineer');
  const [difficulty, setDifficulty] = useState(preferences.difficulty ?? 'medium');
  const [questionCount, setQuestionCount] = useState(String(preferences.questionCount));
  const [formError, setFormError] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [preparingFile, setPreparingFile] = useState(false);
  const [preparedFile, setPreparedFile] = useState(null);
  const [retryFileUpload, setRetryFileUpload] = useState(false);

  useEffect(() => {
    if (notes.length > 0 && !notes.some((note) => String(note.id) === noteSetId)) {
      setNoteSetId(String(notes[0].id));
    }
  }, [noteSetId, notes]);

  const selectedNote = notes.find((note) => String(note.id) === noteSetId);
  const topics = useMemo(() => getTopics(selectedNote), [selectedNote]);
  const selectedTopic = topics.find((topic) => String(topic.id || topic.title) === topicId);

  async function handleFileChange(event) {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    setSelectedFile(file);
    setPreparedFile(null);
    setRetryFileUpload(false);
    setFormError(null);
    if (!file) return;
    if (!SUPPORTED_UPLOAD.test(file.name)) {
      setFormError(new Error('Choose a PDF, DOCX, TXT, Markdown, PNG, JPG, JPEG, WEBP, or GIF file.'));
      return;
    }
    if (file.size === 0) {
      setFormError(new Error('This file is empty. Choose a file that contains your study material.'));
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setFormError(new Error('Choose a file that is 20 MB or smaller.'));
      return;
    }

    setPreparingFile(true);
    try {
      const prepared = await prepareFile(file);
      if (typeof prepared?.text !== 'string' || !prepared.text.trim()) {
        throw new Error('The server did not return readable text from this file.');
      }
      const savedNote = await createNote(prepared.text);
      const noteId = getCreatedNoteId(savedNote);
      const refreshed = await refreshNotes();
      if (!refreshed) {
        throw new Error('Questions were prepared, but your notes could not be refreshed. Please retry.');
      }
      if (!noteId) {
        throw new Error('Questions were prepared, but the server did not return the saved note ID.');
      }
      setNoteSetId(noteId);
      setTopicId('');
      setPreparedFile({
        title: prepared.title || file.name,
        questionCount: prepared.questionCount,
        topicCount: Array.isArray(prepared.topics) ? prepared.topics.length : null,
      });
    } catch (requestError) {
      setRetryFileUpload(true);
      setFormError(requestError);
    } finally {
      setPreparingFile(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    setFormError(null);
    setRetryFileUpload(false);
    if (!selectedNote || selectedNote.id === undefined || selectedNote.id === null) {
      setFormError(new Error('Choose a note set before starting an interview.'));
      return;
    }

    try {
      clearInterview();
      const id = await startInterview({
        noteSetId: selectedNote.id,
        topicId: selectedTopic?.id || null,
        topicTitle: selectedTopic?.title ?? 'All topics',
        role,
        difficulty,
        style,
        questionCount: Number(questionCount),
      });
      const bookQuery = bookId ? `?book=${encodeURIComponent(bookId)}` : '';
      navigate(`/interview/${encodeURIComponent(id)}${bookQuery}`);
    } catch (requestError) {
      setFormError(requestError);
    }
  }

  if (notesLoading && notes.length === 0) {
    return <PageFrame><Loader label="Loading your practice notes..." /></PageFrame>;
  }

  return (
    <PageFrame>
      <section className="setup-panel" aria-labelledby="setup-title">
        <p className="eyebrow">Interview setup</p>
        <h1 id="setup-title">Choose what to practice</h1>
        <p className="welcome-copy">
          Set the pace and focus. IntelliMock will guide you through each answer.
        </p>

        {notesError && notes.length > 0 && <ErrorBanner error={notesError} onRetry={refreshNotes} />}
        {formError && (
          <ErrorBanner
            error={formError}
            onRetry={formError.code === 'BACKEND_UNREACHABLE'
              ? () => (retryFileUpload && selectedFile
                ? fileInputRef.current?.click()
                : formRef.current?.requestSubmit())
              : undefined}
          />
        )}
        <section className="setup-upload" aria-labelledby="setup-upload-title">
          <div className="setup-upload-copy">
            <span className="setup-upload-icon" aria-hidden="true">
              {preparedFile ? <FileCheck2 size={22} /> : <FileUp size={22} />}
            </span>
            <div>
              <h2 id="setup-upload-title">Prepare an interview from a file</h2>
              <p>Upload a PDF, document, or image. We’ll extract the material and prepare questions before you begin.</p>
            </div>
          </div>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept=".pdf,.docx,.txt,.md,.png,.jpg,.jpeg,.webp,.gif,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown,image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileChange}
            aria-label="Choose a PDF, document, or image"
          />
          <Button
            type="button"
            variant="secondary"
            disabled={preparingFile}
            onClick={() => fileInputRef.current?.click()}
          >
            {preparingFile ? 'Preparing questions...' : selectedFile ? 'Choose a different file' : 'Upload PDF, image, or document'}
          </Button>
          {selectedFile && <p className="setup-upload-file">{selectedFile.name}</p>}
          {preparedFile && (
            <p className="setup-upload-success" role="status" aria-live="polite">
              Prepared up to {preparedFile.questionCount} questions
              {preparedFile.topicCount ? ` across ${preparedFile.topicCount} topics` : ''}.
              Choose how many to practice and start when you’re ready.
            </p>
          )}
          <p className="field-hint">PDF, DOCX, TXT, Markdown, PNG, JPG, WEBP, or GIF - up to 20 MB</p>
        </section>

        {notes.length === 0 ? (
          notesError ? (
            <section className="setup-notes-error">
              <ErrorBanner error={notesError} onRetry={refreshNotes} />
            </section>
          ) : (
            <EmptyState
              title="Upload a file or import notes"
              description="Choose a PDF, image, or document above, or import notes manually."
              actionLabel="Import notes manually"
              actionTo="/notes/new"
            />
          )
        ) : (
          <form ref={formRef} className="setup-form" onSubmit={submit}>
            <div className="field">
              <label htmlFor="target-role">Target role</label>
              <input
                id="target-role"
                list="interview-topic-options"
                value={role}
                maxLength={100}
                onChange={(event) => setRole(event.target.value)}
              />
              <datalist id="interview-topic-options">
                <option value="Coding Fundamentals" />
                <option value="Algorithms & DSA" />
                <option value="Frontend Development" />
                <option value="Backend Development" />
                <option value="System Design" />
                <option value="Behavioral Interview" />
                <option value="HR & Career" />
              </datalist>
            </div>
            <div className="field">
              <label htmlFor="note-set">Notes</label>
              <select
                id="note-set"
                value={noteSetId}
                onChange={(event) => {
                  setNoteSetId(event.target.value);
                  setTopicId('');
                  setFormError(null);
                }}
                required
              >
                {notes.map((note) => (
                  <option key={note.id} value={String(note.id)}>{note.title || 'Untitled note set'}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="topic">Topic</label>
              <select
                id="topic"
                value={topicId}
                onChange={(event) => setTopicId(event.target.value)}
              >
                <option value="">All topics</option>
                {topics.map((topic) => (
                  <option key={topic.key} value={String(topic.id || topic.title)}>
                    {topic.title}
                  </option>
                ))}
              </select>
              {topics.length === 0 && (
                <span className="field-hint">This note set has no topic list; the interview will use all topics.</span>
              )}
            </div>

            <div className="field">
              <label htmlFor="interview-style">Interview style</label>
              <select
                id="interview-style"
                value={style}
                onChange={(event) => setStyle(event.target.value)}
              >
                {interviewStyles.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="interview-difficulty">Difficulty</label>
              <select id="interview-difficulty" value={difficulty} onChange={(event) => setDifficulty(event.target.value)}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>

            <div className="field">
              <label htmlFor="question-count">Main questions (3–15)</label>
              <select id="question-count" value={questionCount} onChange={(event) => setQuestionCount(event.target.value)}>
                {Array.from({ length: 13 }, (_, index) => index + 3).map((count) => (
                  <option key={count} value={String(count)}>{count} questions</option>
                ))}
              </select>
            </div>

            <Button className="setup-submit" type="submit" disabled={starting || preparingFile || notes.length === 0}>
              {starting ? 'Starting interview...' : preparedFile ? 'I’m ready — start interview' : 'Start interview'}
            </Button>
          </form>
        )}
      </section>
    </PageFrame>
  );
}
