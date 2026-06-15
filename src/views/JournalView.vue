<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import dayjs from 'dayjs'
import { NButton, NScrollbar, useMessage } from 'naive-ui'
import CalendarView from '../components/CalendarView.vue'
import DayView from '../components/DayView.vue'
import EntryForm from '../components/EntryForm.vue'
import ProjectManager from '../components/ProjectManager.vue'
import { useJournalStore } from '../stores/journal'
import { useProjectStore } from '../stores/project'
import { generateDailyDraft, parseDailyDraft } from '../utils/ai'
import { getEntriesByDateRange } from '../db'
import type { WorkEntry, EntryStatus } from '../db'

const journalStore = useJournalStore()
const projectStore = useProjectStore()
const message = useMessage()

// 表单弹窗
const showForm = ref(false)
const editingEntry = ref<WorkEntry | null>(null)

// 项目管理弹窗
const showProjectManager = ref(false)

// 当前选中的项目过滤（空字符串=全部）
const filterProject = ref('')
// AI 生成中
const aiGenerating = ref(false)

const currentYear = computed(() => parseInt(journalStore.currentMonth.split('-')[0]))
const currentMonth = computed(() => parseInt(journalStore.currentMonth.split('-')[1]))

const dateLabel = computed(() => {
  const d = dayjs(journalStore.selectedDate)
  const weekDays = ['日', '一', '二', '三', '四', '五', '六']
  return `${d.format('YYYY年M月D日')} 星期${weekDays[d.day()]}`
})

// 过滤后的当日条目
const filteredDayEntries = computed(() => {
  if (!filterProject.value) return journalStore.dayEntries
  return journalStore.dayEntries.filter((e) => e.project === filterProject.value)
})

onMounted(() => {
  journalStore.refreshCurrentView()
  projectStore.loadProjects()
})

function selectProject(name: string) {
  filterProject.value = name
}

async function handleAiGenerate() {
  aiGenerating.value = true
  try {
    // 从今天往前追溯 14 天，按项目取最新进展
    const today = journalStore.selectedDate
    const startDate = dayjs(today).subtract(14, 'day').format('YYYY-MM-DD')
    const recentEntries = await getEntriesByDateRange(startDate, today)

    if (recentEntries.length === 0) {
      message.warning('近期没有工作记录，无法生成')
      return
    }

    console.log(`[handleAiGenerate] 从数据库获取 ${recentEntries.length} 条近期记录，日期范围: ${startDate} ~ ${today}`)
    message.info('正在按项目追溯最新进展，调用 AI 生成日报草稿...')
    const rawText = await generateDailyDraft(recentEntries, today)
    console.log(`[handleAiGenerate] AI 原始输出:\n${rawText}`)
    const drafts = parseDailyDraft(rawText)
    console.log(`[handleAiGenerate] 解析出 ${drafts.length} 条草稿:`, drafts.map(d => d.project || '(无项目)'))

    if (drafts.length === 0) {
      message.warning('AI 未能生成有效条目，请手动录入')
      return
    }

    // 按项目去重：同一项目只保留第一条（AI 可能为同一项目生成多条）
    const seenProjects = new Set<string>()
    const dedupedDrafts: typeof drafts = []
    for (const draft of drafts) {
      // 无项目名的条目用 title 去重
      const key = draft.project || `__${draft.title}__`
      if (!seenProjects.has(key)) {
        seenProjects.add(key)
        dedupedDrafts.push(draft)
      }
    }
    if (dedupedDrafts.length < drafts.length) {
      console.log(`[handleAiGenerate] 去重: ${drafts.length} → ${dedupedDrafts.length} 条`)
    }

    // 批量保存 AI 生成的条目（直接入库，最后统一刷新）
    let saved = 0
    for (const draft of dedupedDrafts) {
      await journalStore.createEntrySilent({
        date: journalStore.selectedDate,
        project: draft.project,
        title: draft.title,
        content: draft.content,
        is_important: draft.is_important,
        is_urgent: draft.is_urgent,
        status: 'in_progress',
        tags: '',
      })
      saved++
    }

    // 重置项目过滤器，确保所有新条目可见
    filterProject.value = ''
    await journalStore.refreshCurrentView()
    message.success(`AI 已生成 ${saved} 条日报草稿（原始 ${drafts.length} 条，去重后保留 ${saved} 条）`)
  } catch (e: any) {
    message.error(e.message || 'AI 生成失败')
    console.error(e)
  } finally {
    aiGenerating.value = false
  }
}

function openNewForm() {
  editingEntry.value = null
  showForm.value = true
}

function openEditForm(entry: WorkEntry) {
  editingEntry.value = entry
  showForm.value = true
}

async function handleSave(entry: {
  date: string
  project: string
  title: string
  content: string
  is_important: number
  is_urgent: number
  status: EntryStatus
  tags: string
}) {
  try {
    if (editingEntry.value?.id) {
      await journalStore.editEntry(editingEntry.value.id, entry)
      message.success('更新成功')
    } else {
      // 新增后切换到全部视图，确保新条目可见
      filterProject.value = ''
      await journalStore.createEntry(entry)
      message.success('添加成功')
    }
    showForm.value = false
    editingEntry.value = null
  } catch (e) {
    message.error('操作失败')
    console.error(e)
  }
}

async function handleDelete(id: number) {
  try {
    await journalStore.removeEntry(id)
    message.success('已删除')
  } catch (e) {
    message.error('删除失败')
    console.error(e)
  }
}

async function handleChangeMonth(year: number, month: number) {
  await journalStore.changeMonth(year, month)
}

async function handleSelectDate(date: string) {
  await journalStore.selectDate(date)
}

async function goToday() {
  const today = dayjs().format('YYYY-MM-DD')
  const [y, m] = today.split('-').map(Number)
  await journalStore.changeMonth(y, m)
  await journalStore.selectDate(today)
}
</script>

<template>
  <div class="journal-layout">
    <!-- 左侧栏 -->
    <aside class="sidebar">
      <CalendarView
        :year="currentYear"
        :month="currentMonth"
        :marked-dates="journalStore.markedDates"
        :selected-date="journalStore.selectedDate"
        @select-date="handleSelectDate"
        @change-month="handleChangeMonth"
      />

      <!-- 项目列表 -->
      <div class="project-list-panel">
        <div class="panel-header">项目列表</div>
        <NScrollbar style="max-height: 240px">
          <div
            :class="['project-item', { active: filterProject === '' }]"
            @click="selectProject('')"
          >
            <span class="project-swatch all-swatch">▦</span>
            <span class="project-name">全部</span>
          </div>
          <div
            v-for="p in projectStore.projects"
            :key="p.id"
            :class="['project-item', { active: filterProject === p.name }]"
            @click="selectProject(p.name)"
          >
            <span
              class="project-swatch"
              :style="{ background: p.color }"
            ></span>
            <span class="project-name">{{ p.name }}</span>
          </div>
          <div v-if="projectStore.projects.length === 0" class="project-empty">
            暂无项目，点击下方管理
          </div>
        </NScrollbar>
      </div>

      <div class="sidebar-actions">
        <NButton size="small" block @click="goToday">📅 回到今天</NButton>
        <NButton size="small" block @click="showProjectManager = true">⚙️ 项目管理</NButton>
      </div>
    </aside>

    <!-- 右侧日报视图 -->
    <DayView
      :entries="filteredDayEntries"
      :date-label="dateLabel"
      :filter-project="filterProject || undefined"
      @add="openNewForm"
      @edit="openEditForm"
      @delete="handleDelete"
      @ai-generate="handleAiGenerate"
    />
  </div>

  <!-- 录入/编辑弹窗 -->
  <EntryForm
    :visible="showForm"
    :editing-entry="editingEntry"
    @close="showForm = false; editingEntry = null"
    @save="handleSave"
  />

  <!-- 项目管理弹窗 -->
  <ProjectManager
    :visible="showProjectManager"
    @close="showProjectManager = false"
  />
</template>

<style scoped>
.journal-layout {
  display: flex;
  gap: 16px;
  padding: 16px;
  height: 100%;
}

.sidebar {
  display: flex;
  flex-direction: column;
  gap: 8px;
  flex-shrink: 0;
  width: 280px;
}

/* 项目列表 */
.project-list-panel {
  background: #fff;
  border: 1px solid #e8eaed;
  border-radius: 8px;
  overflow: hidden;
  flex: 1;
  min-height: 0;
}

.panel-header {
  font-size: 12px;
  font-weight: 600;
  color: #999;
  padding: 10px 12px 6px;
  border-bottom: 1px solid #f5f5f5;
}

.project-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-bottom: 1px solid #f8f8f8;
  cursor: pointer;
  transition: background 0.15s;
}

.project-item:last-child {
  border-bottom: none;
}

.project-item:hover {
  background: #f5f7fa;
}

.project-item.active {
  background: #e8f0fe;
}

.project-item.active .project-name {
  font-weight: 600;
  color: #2080f0;
}

.project-swatch {
  width: 18px;
  height: 18px;
  border-radius: 5px;
  flex-shrink: 0;
  border: 1px solid rgba(0, 0, 0, 0.08);
}

.all-swatch {
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  color: #aaa;
  background: #f5f5f5;
}

.project-name {
  font-size: 13px;
  color: #333;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.project-empty {
  padding: 16px;
  text-align: center;
  font-size: 12px;
  color: #bbb;
}

.sidebar-actions {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
</style>
