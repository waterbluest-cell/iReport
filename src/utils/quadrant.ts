// 四象限常量定义和颜色映射
// 重要/紧急 → Eisenhower Matrix

export interface QuadrantInfo {
  label: string
  bgColor: string
  borderColor: string
  icon: string
}

// 四象限定义
export const QUADRANT_MAP: Record<string, QuadrantInfo> = {
  'important-urgent': {
    label: '重要且紧急',
    bgColor: '#FFE4E4',
    borderColor: '#E88B8B',
    icon: '🔴',
  },
  'important-not-urgent': {
    label: '重要不紧急',
    bgColor: '#FFF3CD',
    borderColor: '#D4A843',
    icon: '🟡',
  },
  'not-important-urgent': {
    label: '不重要紧急',
    bgColor: '#D4E6FF',
    borderColor: '#7BAEE0',
    icon: '🔵',
  },
  'not-important-not-urgent': {
    label: '不重要不紧急',
    bgColor: '#F0F0F0',
    borderColor: '#C0C0C0',
    icon: '⚪',
  },
}

// 根据 is_important / is_urgent 返回对应的象限 key
export function getQuadrantKey(isImportant: boolean, isUrgent: boolean): string {
  if (isImportant && isUrgent) return 'important-urgent'
  if (isImportant && !isUrgent) return 'important-not-urgent'
  if (!isImportant && isUrgent) return 'not-important-urgent'
  return 'not-important-not-urgent'
}

// 获取象限信息
export function getQuadrantInfo(isImportant: boolean, isUrgent: boolean): QuadrantInfo {
  return QUADRANT_MAP[getQuadrantKey(isImportant, isUrgent)]
}

// 四象限排序权重（重要且紧急排最前）
export function getQuadrantOrder(isImportant: boolean, isUrgent: boolean): number {
  if (isImportant && isUrgent) return 0
  if (isImportant && !isUrgent) return 1
  if (!isImportant && isUrgent) return 2
  return 3
}

// 四象限分组 key 列表（按优先级排序）
export const QUADRANT_KEYS = [
  'important-urgent',
  'important-not-urgent',
  'not-important-urgent',
  'not-important-not-urgent',
] as const
