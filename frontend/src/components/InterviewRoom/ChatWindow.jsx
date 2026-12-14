import { useEffect, useRef } from 'react';
import FeedbackSummary from './FeedbackSummary.jsx';
import MessageBubble from './MessageBubble.jsx';
import TypingIndicator from './TypingIndicator.jsx';

export default function ChatWindow({ session, onRetry, onRestart }) {
  const scrollRef = useRef(null);
  const shouldAutoScroll = useRef(true);
  const isLoading = session.status === 'loading';

  useEffect(() => {
    if (shouldAutoScroll.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [session.messages, session.status, session.summary, session.error]);

  const handleScroll = () => {
    const element = scrollRef.current;
    if (!element) return;
    shouldAutoScroll.current = element.scrollHeight - element.scrollTop - element.clientHeight < 28;
  };

  return (
    <div className="interview-chat-scroll" ref={scrollRef} onScroll={handleScroll}>
      <div className="chat-message-list" role="log" aria-live="polite" aria-relevant="additions text">
        {session.messages.map((message, index) => (
          <MessageBubble key={`${index}-${message.role}`} message={message} />
        ))}
        {isLoading && <TypingIndicator />}
        {session.error && (
          <div className="chat-error" role="alert">
            <span>{session.error}</span>
            <button type="button" onClick={onRetry} disabled={!navigator.onLine}>Retry</button>
          </div>
        )}
        {session.summary && <FeedbackSummary summary={session.summary} onRestart={onRestart} />}
      </div>
    </div>
  );
}
