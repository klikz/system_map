import { BaseEdge, EdgeLabelRenderer, getBezierPath } from '@xyflow/react'

// Field darajasidagi bog'liqlik: blokdagi field qiymati boshqa blokdan olinadi
// (FK/enum). Nuqtali pushti chiziq + field nomi yorlig'i.
export function FieldEdge({
  id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data, selected,
}) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition,
  })
  return (
    <>
      <BaseEdge id={id} path={path}
        style={{
          stroke: selected ? '#e879f9' : '#c084fc',
          strokeWidth: selected ? 2.8 : 1.6,
          strokeDasharray: '6 5',
          filter: selected ? 'drop-shadow(0 0 5px rgba(232,121,249,.65))' : undefined,
        }} />
      <EdgeLabelRenderer>
        <div className="v2-field-label"
          style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}>
          {data.label}{data.sourceField ? '.' + data.sourceField : ''}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}