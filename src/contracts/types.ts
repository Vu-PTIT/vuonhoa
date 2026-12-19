// src/contracts/types.ts — Hợp đồng giao tiếp bắt buộc giữa các Agent

export type CameraViewMode = 'SHOP_VIEW' | 'GARDEN_VIEW' | 'WORKBENCH_VIEW'
export type QualityTier = 'ULTRA_AAA' | 'HIGH' | 'BALANCED'

export interface FlowerSpecies3DSpec {
  id: string
  nameVi: string
  nameEn: string
  role: 'focal' | 'mass' | 'line' | 'filler' | 'foliage'
  petalLayers: number // Số tầng cánh hoa 3D thật (Phyllotaxis)
  primaryColorHex: string
  secondaryGradientHex: string
  subsurfaceStrength: number // Độ xuyên sáng dưới nắng (0.0 - 1.0)
  stemCurvature: number
  regrowSecondsWithWater: number
}

export interface PlacedStem3D {
  instanceUid: string
  speciesId: string
  direction: [number, number, number] // Vector hướng từ cổ bình 3D
  length: number
  twistRad: number
  leavesRemoved?: boolean
}

export interface Bouquet3DData {
  id: string
  mode: 'order' | 'freeform'
  containerId: string
  wrapId: string | null
  stems: PlacedStem3D[]
}
