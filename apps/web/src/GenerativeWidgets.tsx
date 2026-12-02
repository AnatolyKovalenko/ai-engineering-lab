export interface TaskItem {
  id: string;
  title: string;
  priority: string;
  estimatedHours: string;
  status: string;
}

export function TaskCreatedWidget({ task }: { task: TaskItem }) {
  return (
    <div
      style={{
        padding: 12,
        borderRadius: 8,
        background: '#f0fdf4',
        border: '1px solid #86efac',
        margin: '8px 0',
      }}
    >
      <div style={{ fontSize: 11, color: '#15803d', fontWeight: 'bold' }}>
        TASK SAVED TO POSTGRESQL
      </div>
      <div style={{ fontSize: 15, fontWeight: 'bold', margin: '4px 0', color: '#14532d' }}>
        {task.title}
      </div>
      <div style={{ fontSize: 13, color: '#166534' }}>
        Priority: <strong>{task.priority}</strong> • Estimate:{' '}
        <strong>{task.estimatedHours}h</strong>
      </div>
    </div>
  );
}

export function TaskListWidget({ tasks }: { tasks: TaskItem[] }) {
  if (!tasks.length) {
    return (
      <div style={{ fontSize: 13, color: '#64748b', margin: '8px 0' }}>
        No tasks found in database.
      </div>
    );
  }

  return (
    <div
      style={{
        padding: 12,
        borderRadius: 8,
        background: '#f8fafc',
        border: '1px solid #cbd5e1',
        margin: '8px 0',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 'bold', color: '#475569' }}>
        TASKS FROM POSTGRESQL ({tasks.length})
      </div>
      {tasks.map((t) => (
        <div
          key={t.id}
          style={{
            padding: 8,
            background: '#fff',
            borderRadius: 6,
            border: '1px solid #e2e8f0',
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: 13,
          }}
        >
          <span>
            <strong>{t.title}</strong> ({t.estimatedHours}h)
          </span>
          <span
            style={{
              textTransform: 'uppercase',
              fontSize: 11,
              fontWeight: 'bold',
              color: '#0284c7',
            }}
          >
            {t.priority}
          </span>
        </div>
      ))}
    </div>
  );
}

export interface SourceItem {
  id: string;
  title: string;
  content: string;
  similarity: number;
}

export function SourcesWidget({ sources }: { sources: SourceItem[] }) {
  if (!sources.length) {
    return (
      <div style={{ fontSize: 12, color: '#94a3b8', margin: '6px 0' }}>
        No matching documents found in Knowledge Base.
      </div>
    );
  }

  return (
    <div
      style={{
        padding: 10,
        borderRadius: 8,
        background: '#eff6ff',
        border: '1px solid #bfdbfe',
        margin: '8px 0',
      }}
    >
      <div style={{ fontSize: 11, fontWeight: 'bold', color: '#1d4ed8', marginBottom: 6 }}>
        SOURCES USED ({sources.length})
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        {sources.map((src) => (
          <div
            key={src.id}
            style={{
              padding: 8,
              background: '#fff',
              borderRadius: 6,
              border: '1px solid #dbeafe',
              fontSize: 12,
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontWeight: 'bold',
                color: '#1e3a8a',
              }}
            >
              <span>{src.title}</span>
              <span>{(src.similarity * 100).toFixed(1)}% match</span>
            </div>
            <div style={{ color: '#475569', marginTop: 2 }}>{src.content}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
