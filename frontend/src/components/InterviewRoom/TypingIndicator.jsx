import { Sparkles } from 'lucide-react';

export default function TypingIndicator() {
  return (
    <div className="chat-message is-assistant" role="status" aria-label="Your interviewer is thinking">
      <span className="chat-sparkle-avatar" aria-hidden="true"><Sparkles size={13} /></span>
      <div className="chat-typing" aria-hidden="true"><i /><i /><i /></div>
    </div>
  );
}
