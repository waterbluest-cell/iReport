<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { NDatePicker, NButton, useMessage } from 'naive-ui'
import dayjs from 'dayjs'
import isoWeek from 'dayjs/plugin/isoWeek'
import WeekGoalEditor from '../components/WeekGoalEditor.vue'
import ReportPreview from '../components/ReportPreview.vue'
import { useJournalStore } from '../stores/journal'
import { generateWeeklySummary, filterEndedProjects } from '../utils/ai'
import type { WorkEntry, WeeklyGoal } from '../db'
import { getWeeklyGoals, getEntriesByDateRange, getSetting } from '../db'

dayjs.extend(isoWeek)

const journalStore = useJournalStore()
const message = useMessage()

// 当前周起始日期（周一）
const weekStart = ref(dayjs().startOf('isoWeek').valueOf())
const weekEntries = ref<WorkEntry[]>([])
const weekGoals = ref<WeeklyGoal[]>([])
const loading = ref(false)

const weekLabel = computed(() => {
  const start = dayjs(weekStart.value)
  const end = start.add(6, 'day')
  return `${start.format('YYYY.MM.DD')} - ${end.format('MM.DD')}`
})

const weekStartStr = computed(() => dayjs(weekStart.value).format('YYYY-MM-DD'))
const aiGenerating = ref(false)
const aiSummary = ref('')

watch(weekStart, async (val) => {
  if (!val) return
  loading.value = true
  try {
    const startStr = dayjs(val).format('YYYY-MM-DD')
    weekEntries.value = await journalStore.loadWeekEntries(startStr)
    weekGoals.value = await getWeeklyGoals(startStr)
  } catch (e) {
    console.error(e)
    message.error('加载周报数据失败')
  } finally {
    loading.value = false
  }
}, { immediate: true })

async function handleGoalsChange() {
  weekGoals.value = await getWeeklyGoals(weekStartStr.value)
}

// 监听目标变化，重新加载
watch(weekGoals, () => {}, { deep: true })

function prevWeek() {
  weekStart.value = dayjs(weekStart.value).subtract(7, 'day').valueOf()
}

function nextWeek() {
  weekStart.value = dayjs(weekStart.value).add(7, 'day').valueOf()
}

function goThisWeek() {
  weekStart.value = dayjs().startOf('isoWeek').valueOf()
}

async function handleAiGenerateSummary() {
  if (weekEntries.value.length === 0) {
    message.warning('所选周暂无记录，无法生成')
    return
  }
  aiGenerating.value = true
  try {
    // 加载更广范围的条目（14 天前 ~ 周末），用于检测哪些项目在本周前已结束
    const weekEndStr = dayjs(weekStart.value).add(6, 'day').format('YYYY-MM-DD')
    const lookbackStart = dayjs(weekStart.value).subtract(14, 'day').format('YYYY-MM-DD')
    const allEntries = await getEntriesByDateRange(lookbackStart, weekEndStr)

    // filterEndedProjects 用回溯数据识别已结束项目，但只保留当周条目给 AI
    const filteredAll = filterEndedProjects(allEntries, weekStartStr.value)
    const weekEntriesForAi = filteredAll.filter((e) => e.date >= weekStartStr.value)

    if (weekEntriesForAi.length === 0) {
      message.warning('所选周内所有项目均已结束，无活跃记录')
      return
    }

    // 加载周报模板（如有），模板优先
    const template = await getSetting('weekly_report_template')

    message.info('正在调用 AI 生成本周小结...')
    const summary = await generateWeeklySummary(weekEntriesForAi, weekLabel.value, weekStartStr.value, template || undefined)
    aiSummary.value = summary
    message.success('AI 已生成本周小结')
  } catch (e: any) {
    message.error(e.message || 'AI 生成失败')
    console.error(e)
  } finally {
    aiGenerating.value = false
  }
}
</script>

<template>
  <div class="report-layout">
    <!-- 左侧：周目标 + 周选择 -->
    <aside class="report-sidebar">
      <div class="week-picker">
        <div class="week-nav">
          <NButton size="tiny" @click="prevWeek">‹</NButton>
          <span class="week-label">{{ weekLabel }}</span>
          <NButton size="tiny" @click="nextWeek">›</NButton>
        </div>
        <NDatePicker
          v-model:value="weekStart"
          type="date"
          size="small"
          style="width: 100%"
        />
        <NButton size="small" block style="margin-top: 8px" @click="goThisWeek">
          📅 回到本周
        </NButton>
      </div>

      <WeekGoalEditor
        :week-start="weekStartStr"
        :week-label="weekLabel"
        @update="handleGoalsChange"
      />

      <div class="stats-box">
        <div class="stat-item">
          <span class="stat-num">{{ weekEntries.length }}</span>
          <span class="stat-label">本周记录</span>
        </div>
        <div class="stat-item">
          <span class="stat-num">{{ weekEntries.filter(e => e.is_important === 1).length }}</span>
          <span class="stat-label">重要条目</span>
        </div>
      </div>

      <NButton
        type="warning"
        size="small"
        block
        :loading="aiGenerating"
        @click="handleAiGenerateSummary"
      >
        🤖 AI 生成周报小结
      </NButton>
    </aside>

    <!-- 右侧：周报预览 -->
    <ReportPreview
      :week-start="weekStartStr"
      :week-label="weekLabel"
      :entries="weekEntries"
      :goals="weekGoals"
      :ai-summary="aiSummary"
    />
  </div>
</template>

<style scoped>
.report-layout {
  display: flex;
  gap: 16px;
  padding: 16px;
  height: 100%;
}

.report-sidebar {
  width: 280px;
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.week-picker {
  background: #fff;
  border: 1px solid #e8eaed;
  border-radius: 10px;
  padding: 12px;
}

.week-nav {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.week-label {
  font-size: 13px;
  font-weight: 600;
  color: #333;
}

.stats-box {
  display: flex;
  gap: 8px;
}

.stat-item {
  flex: 1;
  background: #fff;
  border: 1px solid #e8eaed;
  border-radius: 8px;
  padding: 10px;
  text-align: center;
}

.stat-num {
  font-size: 22px;
  font-weight: 700;
  color: #2080f0;
  display: block;
}

.stat-label {
  font-size: 12px;
  color: #999;
}
</style>
