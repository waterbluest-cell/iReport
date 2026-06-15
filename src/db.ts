import Database from '@tauri-apps/plugin-sql'
import { invoke } from '@tauri-apps/api/core'

let DB_URL = 'sqlite:journal.db'
let db: Database | null = null

async function getDbUrl(): Promise<string> {
  if (DB_URL !== 'sqlite:journal.db') return DB_URL
  try {
    DB_URL = await invoke<string>('get_db_url')
  } catch {
    // fallback to relative
  }
  return DB_URL
}

async function getDb(): Promise<Database> {
  if (!db) {
    const url = await getDbUrl()
    db = await Database.load(url)
  }
  return db
}

// ============ Work Entries ============

export type EntryStatus = 'in_progress' | 'completed' | 'suspended' | 'terminated'

export const STATUS_LABELS: Record<EntryStatus, string> = {
  in_progress: '进行中',
  completed: '完成',
  suspended: '挂起',
  terminated: '终止',
}

export const STATUS_COLORS: Record<EntryStatus, { color: string; textColor: string }> = {
  in_progress: { color: '#E8F4FD', textColor: '#1890ff' },
  completed: { color: '#E8F8E8', textColor: '#52c41a' },
  suspended: { color: '#FFF7E6', textColor: '#fa8c16' },
  terminated: { color: '#F5F5F5', textColor: '#999' },
}

export interface WorkEntry {
  id?: number
  date: string
  project: string
  title: string
  content: string
  is_important: number
  is_urgent: number
  status: EntryStatus
  tags: string
  created_at?: string
  updated_at?: string
}

export async function addEntry(entry: Omit<WorkEntry, 'id' | 'created_at' | 'updated_at'>): Promise<number> {
  const d = await getDb()
  const result = await d.execute(
    `INSERT INTO work_entries (date, project, title, content, is_important, is_urgent, status, tags)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [entry.date, entry.project, entry.title, entry.content, entry.is_important, entry.is_urgent, entry.status, entry.tags]
  )
  return result.lastInsertId as number
}

export async function updateEntry(id: number, entry: Omit<WorkEntry, 'id' | 'created_at' | 'updated_at'>): Promise<void> {
  const d = await getDb()
  await d.execute(
    `UPDATE work_entries
     SET date = $1, project = $2, title = $3, content = $4, is_important = $5, is_urgent = $6, status = $7, tags = $8,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $9`,
    [entry.date, entry.project, entry.title, entry.content, entry.is_important, entry.is_urgent, entry.status, entry.tags, id]
  )
}

export async function deleteEntry(id: number): Promise<void> {
  const d = await getDb()
  await d.execute('DELETE FROM work_entries WHERE id = $1', [id])
}

export async function getEntriesByDate(date: string): Promise<WorkEntry[]> {
  const d = await getDb()
  return d.select<WorkEntry[]>(
    'SELECT * FROM work_entries WHERE date = $1 ORDER BY is_important DESC, is_urgent DESC, id DESC',
    [date]
  )
}

export async function getEntriesByWeek(startDate: string, endDate: string): Promise<WorkEntry[]> {
  const d = await getDb()
  return d.select<WorkEntry[]>(
    'SELECT * FROM work_entries WHERE date >= $1 AND date <= $2 ORDER BY date DESC, is_important DESC, is_urgent DESC',
    [startDate, endDate]
  )
}

export async function getEntriesByDateRange(startDate: string, endDate: string): Promise<WorkEntry[]> {
  const d = await getDb()
  return d.select<WorkEntry[]>(
    'SELECT * FROM work_entries WHERE date >= $1 AND date <= $2 ORDER BY date DESC',
    [startDate, endDate]
  )
}

export async function getEntriesByMonth(year: number, month: number): Promise<WorkEntry[]> {
  const d = await getDb()
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  return d.select<WorkEntry[]>(
    "SELECT * FROM work_entries WHERE date LIKE $1 || '%' ORDER BY date DESC",
    [prefix]
  )
}

// 获取有记录的所有日期（用于日历标记）
export async function getDistinctDates(year: number, month: number): Promise<string[]> {
  const d = await getDb()
  const prefix = `${year}-${String(month).padStart(2, '0')}`
  const rows = await d.select<{ date: string }[]>(
    "SELECT DISTINCT date FROM work_entries WHERE date LIKE $1 || '%' ORDER BY date",
    [prefix]
  )
  return rows.map((r) => r.date)
}

// ============ Projects ============

export interface Project {
  id?: number
  name: string
  color: string
}

export async function getProjects(): Promise<Project[]> {
  const d = await getDb()
  return d.select<Project[]>('SELECT * FROM projects ORDER BY name')
}

export async function addProject(name: string, color: string): Promise<number> {
  const d = await getDb()
  const result = await d.execute(
    'INSERT INTO projects (name, color) VALUES ($1, $2)',
    [name, color]
  )
  return result.lastInsertId as number
}

export async function deleteProject(id: number): Promise<void> {
  const d = await getDb()
  await d.execute('DELETE FROM projects WHERE id = $1', [id])
}

// ============ Weekly Goals ============

export interface WeeklyGoal {
  id?: number
  week_start: string
  content: string
}

export async function getWeeklyGoals(weekStart: string): Promise<WeeklyGoal[]> {
  const d = await getDb()
  return d.select<WeeklyGoal[]>(
    'SELECT * FROM weekly_goals WHERE week_start = $1 ORDER BY id',
    [weekStart]
  )
}

export async function addWeeklyGoal(weekStart: string, content: string): Promise<number> {
  const d = await getDb()
  const result = await d.execute(
    'INSERT INTO weekly_goals (week_start, content) VALUES ($1, $2)',
    [weekStart, content]
  )
  return result.lastInsertId as number
}

export async function deleteWeeklyGoal(id: number): Promise<void> {
  const d = await getDb()
  await d.execute('DELETE FROM weekly_goals WHERE id = $1', [id])
}

export async function clearWeeklyGoals(weekStart: string): Promise<void> {
  const d = await getDb()
  await d.execute('DELETE FROM weekly_goals WHERE week_start = $1', [weekStart])
}

// ============ App Settings ============

export async function getSetting(key: string): Promise<string> {
  const d = await getDb()
  const rows = await d.select<{ value: string }[]>(
    'SELECT value FROM app_settings WHERE key = $1',
    [key]
  )
  return rows[0]?.value || ''
}

export async function setSetting(key: string, value: string): Promise<void> {
  const d = await getDb()
  await d.execute(
    'INSERT INTO app_settings (key, value) VALUES ($1, $2) ON CONFLICT(key) DO UPDATE SET value = $2',
    [key, value]
  )
}

export async function getApiConfig() {
  const [baseUrl, key, model] = await Promise.all([
    getSetting('api_base_url'),
    getSetting('api_key'),
    getSetting('api_model'),
  ])
  return { baseUrl, key, model }
}
