/** Top-level weighted metrics that drive the renovation queue score. */
export type QueueMetricId =
  | 'campusAge'
  | 'facilitiesCondition'
  | 'facilitiesSuitability'
  | 'relocatables'
  | 'equity'
  | 'capacity'

export type FacilitiesConditionSubId =
  | 'mechanical'
  | 'electrical'
  | 'plumbing'
  | 'hvac'

export type FacilitiesSuitabilitySubId =
  | 'designFeatures'
  | 'spaceSufficiency'
  | 'programAdjacency'

export type QueueSubMetricId =
  | FacilitiesConditionSubId
  | FacilitiesSuitabilitySubId

export type QueueMetricWeights = Record<QueueMetricId, number>
export type FacilitiesConditionWeights = Record<FacilitiesConditionSubId, number>
export type FacilitiesSuitabilityWeights = Record<
  FacilitiesSuitabilitySubId,
  number
>

export type QueueSubMetricWeights = {
  facilitiesCondition: FacilitiesConditionWeights
  facilitiesSuitability: FacilitiesSuitabilityWeights
}

export type QueueSubMetricRow = {
  id: QueueSubMetricId
  label: string
  description: string
}

export type QueueMetricRow = {
  id: QueueMetricId
  label: string
  description: string
  /** False when no school dataset feeds this metric yet. */
  hasSchoolData: boolean
  subMetrics?: QueueSubMetricRow[]
}

export const queueMetricRows: QueueMetricRow[] = [
  {
    id: 'campusAge',
    label: 'Campus Age',
    hasSchoolData: true,
    description:
      'How old the campus and its major buildings are, relative to expected service life.',
  },
  {
    id: 'facilitiesCondition',
    label: 'Facilities Condition',
    hasSchoolData: false,
    description:
      'Physical condition of major building systems that affect reliability and maintenance need.',
    subMetrics: [
      {
        id: 'mechanical',
        label: 'Mechanical',
        description: 'Condition of mechanical systems beyond dedicated HVAC equipment.',
      },
      {
        id: 'electrical',
        label: 'Electrical',
        description: 'Condition of electrical distribution, panels, and related infrastructure.',
      },
      {
        id: 'plumbing',
        label: 'Plumbing',
        description: 'Condition of plumbing systems that support school operations.',
      },
      {
        id: 'hvac',
        label: 'HVAC',
        description: 'Condition of heating, ventilation, and air-conditioning systems.',
      },
    ],
  },
  {
    id: 'facilitiesSuitability',
    label: 'Facilities Suitability',
    hasSchoolData: true,
    description:
      'How well the facility supports educational programs through design, space, and adjacency.',
    subMetrics: [
      {
        id: 'designFeatures',
        label: 'Design Features',
        description:
          'How the amenities and design of spaces in a school support teaching and learning.',
      },
      {
        id: 'spaceSufficiency',
        label: 'Space Sufficiency',
        description:
          'Whether a school has sufficient space to support the students and staff.',
      },
      {
        id: 'programAdjacency',
        label: 'Program Adjacency',
        description:
          'How effectively related program areas are located near each other.',
      },
    ],
  },
  {
    id: 'relocatables',
    label: 'Relocatables',
    hasSchoolData: false,
    description:
      'Reliance on relocatable (portable) classrooms relative to permanent instructional space.',
  },
  {
    id: 'equity',
    label: 'Equity',
    hasSchoolData: false,
    description:
      'How equitably facility conditions and resources are distributed across the school community.',
  },
  {
    id: 'capacity',
    label: 'Capacity',
    hasSchoolData: true,
    description:
      'How well current enrollment fits design and program capacity (Adopted CIP FY2027–31).',
  },
]

/** Default starting weights (sum = 100). */
export const defaultQueueMetricWeights: QueueMetricWeights = {
  campusAge: 5,
  facilitiesCondition: 40,
  facilitiesSuitability: 20,
  relocatables: 10,
  equity: 15,
  capacity: 10,
}

export const defaultQueueSubMetricWeights: QueueSubMetricWeights = {
  facilitiesCondition: {
    mechanical: 25,
    electrical: 25,
    plumbing: 25,
    hvac: 25,
  },
  facilitiesSuitability: {
    designFeatures: 34,
    spaceSufficiency: 33,
    programAdjacency: 33,
  },
}
