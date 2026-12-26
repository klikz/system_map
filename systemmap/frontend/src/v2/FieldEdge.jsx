import { BaseEdge, EdgeLabelRenderer, getBezierPath } from '@xyflow/react'

// Field darajasidagi bog'liqlik: blokdagi field qiymati boshqa blokdan olinadi
// (FK/enum). Nuqtali pushti chiziq + field nomi yorlig'i.
export function FieldEdge({
  id, sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data,
}) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition,
  })
  return (
    <>
      <BaseEdge id={id} path={path}
        style={{ stroke: '#c084fc', strokeWidth: 1.6, strokeDasharray: '6 5' }} />
      <EdgeLabelRenderer>
        <div className="v2-field-label"
          style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}>
          {data.label}{data.sourceField ? '.' + data.sourceField : ''}
        </div>
      </EdgeLabelRenderer>
    </>
  )
}