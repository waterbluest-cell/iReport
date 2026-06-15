import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import dayjs from 'dayjs'
import isoWeek from 'dayjs/plugin/isoWeek'
import {
  addEntry,
  updateEntry,
  deleteEntry,
  getEntriesByDate,
  getEntriesByWeek,
  getEntriesByMonth,
  getDistinctDates,
  type WorkEntry,
} from '../db'

dayjs.extend(isoWeek)

export const useJournalStore = defineStore('journal', () => {
  // 当前选中日期
  const selectedDate = ref(dayjs().format('YYYY-MM-DD'))
  // 当前选中月份
  const currentMonth = ref(dayjs().format('YYYY-MM'))
  // 当日条目
  const dayEntries = ref<WorkEntry[]>([])
  // 当月有记录的日期
  const markedDates = ref<Set<string>>(new Set())
  // loading
  const loading = ref(false)
  // 当月全部条目
  const monthEntries = ref<WorkEntry[]>([])
  // 排序方式: 'time' | 'importance'
  const sortBy = ref<'time' | 'importance'>('time')
  // 排序方向: 'asc' | 'desc'
  const sortOrder = ref<'asc' | 'desc'>('desc')

  // 排序后的当月条目
  const sortedMonthEntries = computed(() => {
    const entries = [...monthEntries.value]
    if (sortBy.value === 'time') {
      entries.sort((a, b) => {
        const cmp = (a.created_at || '').localeCompare(b.created_at || '')
        return sortOrder.value === 'asc' ? cmp : -cmp
      })
    } else {
      entries.sort((a, b) => {
        const ia = a.is_important * 2 + a.is_urgent
        const ib = b.is_important * 2 + b.is_urgent
        return sortOrder.value === 'asc' ? ia - ib : ib - ia
      })
    }
    return entries
  })

  // 加载当月全部条目
  async function loadMonthEntries() {
    const [year, month] = currentMonth.value.split('-').map(Number)
    monthEntries.value = await getEntriesByMonth(year, month)
  }

  // 加载当日条目
  async function loadDayEntries(date?: string) {
    loading.value = true
    try {
      const d = date || selectedDate.value
      dayEntries.value = await getEntriesByDate(d)
    } finally {
      loading.value = false
    }
  }

  // 加载当月有记录的日期
  async function loadMarkedDates() {
    const [year, month] = currentMonth.value.split('-').map(Number)
    const dates = await getDistinctDates(year, month)
    markedDates.value = new Set(dates)
  }

  // 选择日期
  async function selectDate(date: string) {
    selectedDate.value = date
    await loadDayEntries(date)
  }

  // 切换月份
  async function changeMonth(year: number, month: number) {
    currentMonth.value = `${year}-${String(month).padStart(2, '0')}`
    await Promise.all([loadMarkedDates(), loadMonthEntries()])
  }

  // 新增条目
  async function createEntry(entry: Omit<WorkEntry, 'id' | 'created_at' | 'updated_at'>) {
    await addEntry(entry)
    await refreshCurrentView()
  }

  // 批量新增用：只入库不刷新
  async function createEntrySilent(entry: Omit<WorkEntry, 'id' | 'created_at' | 'updated_at'>) {
    await addEntry(entry)
  }

  // 更新条目
  async function editEntry(id: number, entry: Omit<WorkEntry, 'id' | 'created_at' | 'updated_at'>) {
    await updateEntry(id, entry)
    await refreshCurrentView()
  }

  // 删除条目
  async function removeEntry(id: number) {
    await deleteEntry(id)
    await refreshCurrentView()
  }

  // 获取一周的条目（用于周报）
  async function loadWeekEntries(startDate: string): Promise<WorkEntry[]> {
    const endDate = dayjs(startDate).add(6, 'day').format('YYYY-MM-DD')
    return getEntriesByWeek(startDate, endDate)
  }

  // 刷新当前视图
  async function refreshCurrentView() {
    await Promise.all([loadDayEntries(), loadMarkedDates(), loadMonthEntries()])
  }

  return {
    selectedDate,
    currentMonth,
    dayEntries,
    monthEntries,
    sortedMonthEntries,
    sortBy,
    sortOrder,
    markedDates,
    loading,
    loadDayEntries,
    loadMarkedDates,
    loadMonthEntries,
    selectDate,
    changeMonth,
    createEntry,
    createEntrySilent,
    editEntry,
    removeEntry,
    loadWeekEntries,
    refreshCurrentView,
  }
})
