import {
  facilitySuitabilityColors,
  facilitySuitabilityOverallColors,
  type FacilitySuitabilityBand,
  type FacilitySuitabilityRating,
} from '../../config/legend'
import {
  facilitySuitabilityTree,
  type SuitabilityMetricNode,
} from '../../config/facilitySuitabilityTree'
import {
  parseFacilitySuitabilityRating,
  parseFsScore,
  scoreToFacilitySuitability,
  scoreToFacilitySuitabilityBand,
} from '../../lib/facilitySuitability'
import { textColorOn } from '../../lib/textColorOn'
import { MetricInfoButton } from '../ui/MetricInfoButton'
import './FacilitySuitabilityTable.css'

type Props = {
  properties: Record<string, unknown>
}

function badgeTextColor(fill: string): string {
  return textColorOn(fill)
}

function overallCategoryFor(
  props: Record<string, unknown>,
  field: string,
): FacilitySuitabilityRating | null {
  const labeled = parseFacilitySuitabilityRating(props[field])
  if (labeled) return labeled
  const score = parseFsScore(props[field])
  if (score == null) return null
  return scoreToFacilitySuitability(score)
}

function bandCategoryFor(
  props: Record<string, unknown>,
  field: string,
): FacilitySuitabilityBand | null {
  const score = parseFsScore(props[field])
  if (score == null) return null
  return scoreToFacilitySuitabilityBand(score)
}

function CategoryBadge({
  category,
  scale,
}: {
  category: FacilitySuitabilityRating | FacilitySuitabilityBand | null
  scale: 'overall' | 'band'
}) {
  if (!category) return <span className="fs-table-na">—</span>
  const color =
    scale === 'overall'
      ? facilitySuitabilityOverallColors[category as FacilitySuitabilityRating]
      : facilitySuitabilityColors[category as FacilitySuitabilityBand]
  return (
    <span
      className="fs-table-badge"
      style={{ background: color, color: badgeTextColor(color) }}
    >
      {category}
    </span>
  )
}

function LabelWithInfo({
  id,
  label,
  description,
  items,
  as: Tag,
}: {
  id?: string
  label: string
  description?: string
  items?: { label: string; description: string }[]
  as: 'h3' | 'h4' | 'span'
}) {
  const className =
    Tag === 'h3'
      ? 'fs-table-title'
      : Tag === 'h4'
        ? 'fs-card-title'
        : 'fs-leaf-label'

  return (
    <div className="fs-label-with-info">
      <Tag id={id} className={className}>
        {label}
      </Tag>
      {description ? (
        <MetricInfoButton
          label={label}
          description={description}
          items={items}
        />
      ) : null}
    </div>
  )
}

function SubcategoryCard({
  node,
  props,
}: {
  node: SuitabilityMetricNode
  props: Record<string, unknown>
}) {
  const category = bandCategoryFor(props, node.field)
  const leaves = node.children ?? []

  return (
    <article className="fs-card" aria-labelledby={`fs-card-${node.id}`}>
      <header className="fs-card-header">
        <LabelWithInfo
          id={`fs-card-${node.id}`}
          label={node.label}
          description={node.description}
          items={leaves.map((leaf) => ({
            label: leaf.label,
            description: leaf.description,
          }))}
          as="h4"
        />
        <CategoryBadge category={category} scale="band" />
      </header>

      <table className="fs-table">
        <tbody>
          {leaves.map((leaf) => (
            <tr key={leaf.id} className="fs-table-row">
              <th scope="row">{leaf.label}</th>
              <td>
                <CategoryBadge
                  category={bandCategoryFor(props, leaf.field)}
                  scale="band"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </article>
  )
}

export function FacilitySuitabilityTable({ properties }: Props) {
  const overall = overallCategoryFor(properties, facilitySuitabilityTree.field)
  const subcategories = facilitySuitabilityTree.children ?? []

  return (
    <section className="fs-table-panel" aria-labelledby="fs-table-heading">
      <header className="fs-table-header">
        <LabelWithInfo
          id="fs-table-heading"
          label={facilitySuitabilityTree.label}
          description={facilitySuitabilityTree.description}
          as="h3"
        />
        <CategoryBadge category={overall} scale="overall" />
      </header>

      <div className="fs-card-grid">
        {subcategories.map((node) => (
          <SubcategoryCard key={node.id} node={node} props={properties} />
        ))}
      </div>
    </section>
  )
}
