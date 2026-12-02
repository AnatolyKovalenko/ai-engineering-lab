import { useState } from 'react';

interface SearchResult {
  id: string;
  title: string;
  content: string;
  similarity: number;
}

export function KnowledgeBase() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim() || saving) return;

    setSaving(true);
    setSaveMessage('Enqueueing job in Redis...');

    try {
      const res = await fetch('http://localhost:3000/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, content }),
      });
      if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

      const { jobId } = await res.json();
      setSaveMessage(`Job #${jobId} queued. Worker is generating embeddings...`);

      // Poll job status until worker completes
      const pollInterval = setInterval(async () => {
        try {
          const statusRes = await fetch(`http://localhost:3000/api/jobs/${jobId}`);
          const jobData = await statusRes.json();

          if (jobData.state === 'completed') {
            clearInterval(pollInterval);
            setTitle('');
            setContent('');
            setSaveMessage(`Indexed! Document "${jobData.result.title}" saved to pgvector.`);
            setSaving(false);
          } else if (jobData.state === 'failed') {
            clearInterval(pollInterval);
            setSaveMessage(`Job #${jobId} failed during indexing.`);
            setSaving(false);
          }
        } catch {
          clearInterval(pollInterval);
          setSaving(false);
        }
      }, 1000);
    } catch (err) {
      setSaveMessage(err instanceof Error ? err.message : 'Failed to enqueue');
      setSaving(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim() || searching) return;

    setSearching(true);
    try {
      const res = await fetch('http://localhost:3000/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
      });
      if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

      const data = await res.json();
      setResults(data.results || []);
    } catch (err) {
      console.error('Search failed:', err);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div style={{ marginTop: 40, paddingTop: 24, borderTop: '2px solid #eee' }}>
      <h2>Knowledge Base — Semantic Search (pgvector)</h2>

      {/* Add Document Form */}
      <form
        onSubmit={handleSave}
        style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 24 }}
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Document title (e.g., Auth Policy)"
          style={{ padding: 8, fontSize: 15 }}
        />
        <textarea
          rows={3}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Document content (e.g., Users must reset their password every 90 days via SSO...)"
          style={{ padding: 8, fontSize: 15, fontFamily: 'inherit' }}
        />
        <button
          type="submit"
          disabled={saving || !title.trim() || !content.trim()}
          style={{ padding: '8px 16px', alignSelf: 'flex-start' }}
        >
          {saving ? 'Generating Embedding...' : 'Save to Vector DB'}
        </button>
        {saveMessage && <div style={{ fontSize: 13, color: '#15803d' }}>{saveMessage}</div>}
      </form>

      {/* Semantic Search Form */}
      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by meaning (e.g., how to recover account access)..."
          style={{ flex: 1, padding: 8, fontSize: 15 }}
        />
        <button type="submit" disabled={searching || !query.trim()} style={{ padding: '8px 16px' }}>
          {searching ? 'Searching...' : 'Semantic Search'}
        </button>
      </form>

      {/* Search Results */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {results.map((item) => (
          <div
            key={item.id}
            style={{
              padding: 12,
              borderRadius: 8,
              background: '#f8fafc',
              border: '1px solid #cbd5e1',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
              <strong>{item.title}</strong>
              <span style={{ fontSize: 12, color: '#0284c7', fontWeight: 'bold' }}>
                Match: {(item.similarity * 100).toFixed(1)}%
              </span>
            </div>
            <div style={{ fontSize: 14, color: '#334155' }}>{item.content}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
