export default function ProgressNotice({ loaded, storageError }) {
  if (storageError) {
    return <p className="career-progress-notice" role="status">{storageError}</p>;
  }
  if (!loaded) {
    return <p className="career-progress-notice" role="status">Restoring saved chapter progress…</p>;
  }
  return null;
}
