import { useState } from 'react';
import type { TaskExtraction } from '@repo/shared';

export function TaskExtractor() {
  const [rawText, setRawText] = useState('');
  const [result, setResult] = useState<TaskExtraction | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rawText.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      const res = await fetch('http://localhost:3000/api/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawText }),
      });

      if (!res.ok) throw new Error(`HTTP error: ${res.status}`);

      const data: TaskExtraction = await res.json();
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Extraction failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ marginTop: 40, paddingTop: 24, borderTop: '2px solid #eee' }}>
      <h2>Structured Output — Task Extractor</h2>
      <p style={{ color: '#666', fontSize: 14 }}>
        Paste any messy message or bug report, and AI will convert it into a strictly typed JSON
        object.
      </p>

      <form onSubmit={handleExtract} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <textarea
          rows={4}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="e.g., Hey team, payment page crashes on Safari when applying promo code WINTER26. Need a hotfix ASAP, probably 3 hours of work..."
          style={{ padding: 10, fontSize: 15, fontFamily: 'inherit' }}
        />
        <button
          type="submit"
          disabled={loading || !rawText.trim()}
          style={{ padding: '10px 20px', alignSelf: 'flex-start' }}
        >
          {loading ? 'Extracting...' : 'Extract Task JSON'}
        </button>
      </form>

      {error && <div style={{ color: 'red', marginTop: 12 }}>Error: {error}</div>}

      {result && (
        <div
          style={{
            marginTop: 20,
            padding: 16,
            borderRadius: 8,
            background: '#f8fafc',
            border: '1px solid #cbd5e1',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>{result.title}</h3>
            <span
              style={{
                padding: '4px 8px',
                borderRadius: 4,
                fontSize: 12,
                fontWeight: 'bold',
                textTransform: 'uppercase',
                background:
                  result.priority === 'critical' || result.priority === 'high'
                    ? '#fee2e2'
                    : '#e0f2fe',
                color:
                  result.priority === 'critical' || result.priority === 'high'
                    ? '#991b1b'
                    : '#075985',
              }}
            >
              {result.priority} • {result.category}
            </span>
          </div>

          <p style={{ margin: '10px 0', color: '#334155' }}>{result.summary}</p>

          <div style={{ fontSize: 14, color: '#475569' }}>
            <strong>Estimate:</strong> {result.estimatedHours}h
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            {result.tags.map((tag) => (
              <span
                key={tag}
                style={{
                  background: '#e2e8f0',
                  padding: '2px 8px',
                  borderRadius: 12,
                  fontSize: 12,
                }}
              >
                #{tag}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
