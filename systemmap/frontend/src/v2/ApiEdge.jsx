import { BaseEdge, EdgeLabelRenderer, getBezierPath } from '@xyflow/react'

// Strelka + o'rtasidagi API icon. Icon bosilsa — ma'lumot almashinuv API paneli.
export function ApiEdge({
  id, sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition, data, selected,
}) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition,
  })
  const color = data.color || '#64748b'
  const hasApi = !!(data.conn?.api_url || data.conn?.auth_note)

  return (
    <>
      <BaseEdge id={id} path={path}
        style={{
          stroke: color,
          strokeWidth: selected ? 3 : (data.conn?.schedule === 'real-time' ? 2.5 : 1.8),
          strokeDasharray: data.conn?.direction === 'two-way' ? 'none' : 'none',
        }}
        markerEnd={data.conn?.direction === 'two-way' ? undefined : 'url(#v2-arrow)'}
        markerStart={data.conn?.direction === 'two-way' ? 'url(#v2-arrow-start)' : undefined}
      />
      <EdgeLabelRenderer>
        <div
          className={'v2-edge-icon' + (hasApi ? ' has-api' : '') + (selected ? ' sel' : '')}
          style={{
            transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
            borderColor: color,
          }}
          title={data.conn?.api_url
            ? 'API: ' + data.conn.api_url + '\n(bosib yuborish/qaytarish ma\'lumotlarini ko\'ring)'
            : (data.conn?.label || 'Bog\'liqlik — bosib tahrirlang')}
          onClick={e => { e.stopPropagation(); data.onOpenConn(data.conn, e.clientX, e.clientY) }}
        >
          <span className="v2-edge-icon-glyph">{hasApi ? '⚡' : '🔗'}</span>
        </div>
      </EdgeLabelRenderer>
    </>
  )
}