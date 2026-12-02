import { useEffect, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport } from 'ai';
import { TaskExtractor } from './TaskExtractor';
import {
  SourcesWidget,
  TaskCreatedWidget,
  TaskListWidget,
  type SourceItem,
  type TaskItem,
} from './GenerativeWidgets';
import { KnowledgeBase } from './KnowledgeBase';

export function App() {
  const [input, setInput] = useState('');
  const { messages, sendMessage, setMessages, status, error } = useChat({
    transport: new DefaultChatTransport({
      api: 'http://localhost:3000/api/chat',
    }),
  });

  // Load persisted chat history from PostgreSQL on initial mount
  useEffect(() => {
    let isMounted = true;
    const loadHistory = async () => {
      try {
        const res = await fetch('http://localhost:3000/api/chat');
        if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);

        const data = await res.json();
        if (isMounted && data.messages?.length) {
          setMessages(data.messages);
        }
      } catch (err) {
        console.error('Failed to load chat history:', err);
      }
    };

    loadHistory();

    return () => {
      isMounted = false;
    };
  }, [setMessages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || status !== 'ready') return;
    sendMessage({ text: input });
    setInput('');
  };

  const handleClearChat = async () => {
    if (status !== 'ready') return;

    try {
      const res = await fetch('http://localhost:3000/api/chat', {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

      setMessages([]);
    } catch (err) {
      console.error('Failed to clear chat:', err);
    }
  };

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', fontFamily: 'sans-serif' }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <h2 style={{ margin: 0 }}>AI Engineering Lab — Persistent Chat</h2>
        <button
          type="button"
          onClick={handleClearChat}
          disabled={status !== 'ready' || messages.length === 0}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid #cbd5e1',
            background: '#fff',
            cursor: 'pointer',
            fontSize: 13,
          }}
        >
          Clear Chat
        </button>
      </div>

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
            <strong>{m.role === 'user' ? 'You: ' : 'AI: '}</strong>
            {m.parts.map((part, i) => {
              if (part.type === 'text') {
                return <span key={i}>{part.text}</span>;
              }

              if (part.type === 'tool-createTask') {
                if (part.state === 'output-available') {
                  return <TaskCreatedWidget key={i} task={part.output as TaskItem} />;
                }
                return (
                  <div key={i} style={{ fontSize: 13, color: '#64748b' }}>
                    Saving task...
                  </div>
                );
              }

              if (part.type === 'tool-listTasks') {
                if (part.state === 'output-available') {
                  const output = part.output as { tasks: TaskItem[] };
                  return <TaskListWidget key={i} tasks={output.tasks} />;
                }
                return (
                  <div key={i} style={{ fontSize: 13, color: '#64748b' }}>
                    Loading tasks...
                  </div>
                );
              }

              if (part.type === 'tool-searchKnowledgeBase') {
                if (part.state === 'output-available') {
                  const output = part.output as { sources: SourceItem[] };
                  return <SourcesWidget key={i} sources={output.sources} />;
                }
                return (
                  <div key={i} style={{ fontSize: 13, color: '#64748b' }}>
                    Searching knowledge base...
                  </div>
                );
              }

              return null;
            })}
          </div>
        ))}
      </div>

      {error && <div style={{ color: 'red', marginBottom: 12 }}>Error: {error.message}</div>}

      <form onSubmit={handleSubmit} style={{ display: 'flex', gap: 8 }}>
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message..."
          style={{ flex: 1, padding: 10, fontSize: 16 }}
        />
        <button type="submit" disabled={status !== 'ready'} style={{ padding: '10px 20px' }}>
          {status === 'ready' ? 'Send' : 'Thinking...'}
        </button>
      </form>

      <TaskExtractor />
      <KnowledgeBase />
    </div>
  );
}

export default App;
