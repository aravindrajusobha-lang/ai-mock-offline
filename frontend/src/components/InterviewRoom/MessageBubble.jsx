import { Sparkles } from 'lucide-react';

export default function MessageBubble({ message }) {
  const isAssistant = message.role === 'assistant';
  return (
    <div className={`chat-message${isAssistant ? ' is-assistant' : ' is-user'}`}>
      {isAssistant && <span className="chat-sparkle-avatar" aria-hidden="true"><Sparkles size={13} /></span>}
      <div className="chat-bubble">{message.content}</div>
    </div>
  );
}
