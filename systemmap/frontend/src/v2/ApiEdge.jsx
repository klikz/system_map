import { BaseEdge, getBezierPath } from '@xyflow/react'

// Strelka + o'rtasidagi icon.
// MUHIM: icon EdgeLabelRenderer emas, edge'ning O'Z SVG sider chiziladi —
// shuning uchun u har doim chiziqning o'rtasida turadi va zoom/surishda
// chiziq bilan birga harakatlanadi (joyi o'zgarmaydi).
export function ApiEdge({
  id, sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition, data, selected,
}) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition,
  })
  const color = data.color || '#64748b'
  const conn = data.conn || {}
  const hasApi = !!(conn.api_url || conn.auth_note)
  const ring = hasApi ? '#fbbf24' : (selected ? '#22d3ee' : color)

  return (
    <>
      <BaseEdge id={id} path={path}
        style={{
          stroke: color,
          strokeWidth: selected ? 3 : (conn.schedule === 'real-time' ? 2.5 : 1.8),
        }}
        markerEnd={conn.direction === 'two-way' ? undefined : 'url(#v2-arrow)'}
        markerStart={conn.direction === 'two-way' ? 'url(#v2-arrow-start)' : undefined}
      />

      {/* Icon — edge koordinatalarida, chiziq o'rtasida */}
      <g
        transform={`translate(${labelX}, ${labelY})`}
        style={{ cursor: 'pointer', pointerEvents: 'all' }}
        onClick={e => { e.stopPropagation(); data.onOpenConn(conn) }}
      >
        {/* katta shaffof hit-area — bosish oson bo'lishi uchun */}
        <circle r={20} fill="transparent" />
        <circle r={13} fill="#0f172a" stroke={ring} strokeWidth={2.5}
          style={hasApi ? { filter: 'drop-shadow(0 0 7px rgba(251,191,36,.75))' }
                         : (selected ? { filter: 'drop-shadow(0 0 6px rgba(34,211,238,.7))' } : undefined)} />
        <text textAnchor="middle" dominantBaseline="central" fontSize={13}
          style={{ pointerEvents: 'none', userSelect: 'none' }}>
          {hasApi ? '⚡' : '🔗'}
        </text>
      </g>
    </>
  )
}