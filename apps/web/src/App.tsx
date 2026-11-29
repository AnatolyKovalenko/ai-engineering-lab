import { useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';

export function App() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, status, error } = useChat({
    transport: new DefaultChatTransport({
      api: 'http://localhost:3000/api/chat',
    }),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || status !== 'ready') return;
    sendMessage({ text: input });
    setInput('');
  };

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', fontFamily: 'sans-serif' }}>
      <h2>AI Engineering Lab — Chat</h2>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 20 }}>
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              padding: 12,
              borderRadius: 8,
              background: m.role === 'user' ? '#e3f2fd' : '#f5f5f5',
            }}
          >
            <strong>{m.role === 'user' ? 'Ти: ' : 'AI: '}</strong>
            {m.parts.map((part, i) =>
              part.type === 'text' ? <span key={i}>{part.text}</span> : null
            )}
          </div>
        ))}
      </div>

      {error && (
        <div style={{ color: 'red', marginBottom: 12 }}>
          Помилка: {error.message}
        </div>
      )}

      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Напиши запит..."
          style={{ flex: 1, padding: 10, fontSize: 16 }}
        />
        <button type="submit" disabled={status !== 'ready'} style={{ padding: '10px 20px' }}>
          {status === 'ready' ? 'Надіслати' : 'Думає...'}
        </button>
      </form>
    </div>
  );
}

export default App;
