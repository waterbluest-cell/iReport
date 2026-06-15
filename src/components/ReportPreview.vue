<script setup lang="ts">
import { computed, ref, reactive, watch } from 'vue'
import { NButton, NSpace, NEmpty, NScrollbar, useMessage } from 'naive-ui'
import { writeText } from '@tauri-apps/plugin-clipboard-manager'
import { save } from '@tauri-apps/plugin-dialog'
import { writeTextFile } from '@tauri-apps/plugin-fs'
import dayjs from 'dayjs'
import { QUADRANT_MAP, QUADRANT_KEYS, getQuadrantKey, getQuadrantOrder } from '../utils/quadrant'
import { STATUS_LABELS, type WorkEntry, type WeeklyGoal } from '../db'

const props = defineProps<{
  weekStart: string
  weekLabel: string
  entries: WorkEntry[]
  goals: WeeklyGoal[]
  aiSummary?: string
}>()

const message = useMessage()
const summary = ref('')

watch(
  () => props.aiSummary,
  (val) => {
    if (val) summary.value = val
  }
)

// 导出四象限过滤 — 默认只勾选重要
const filterQuads = reactive<Record<string, boolean>>({
  'important-urgent': true,
  'important-not-urgent': true,
  'not-important-urgent': false,
  'not-important-not-urgent': false,
})

function toggleFilter(key: string) {
  filterQuads[key] = !filterQuads[key]
}

// 根据过滤条件筛选
const filteredEntries = computed(() => {
  return props.entries
    .filter((e) => {
      const key = getQuadrantKey(e.is_important === 1, e.is_urgent === 1)
      return filterQuads[key]
    })
    .sort((a, b) => {
      const orderA = getQuadrantOrder(a.is_important === 1, a.is_urgent === 1)
      const orderB = getQuadrantOrder(b.is_important === 1, b.is_urgent === 1)
      if (orderA !== orderB) return orderA - orderB
      return a.date.localeCompare(b.date)
    })
})

// 按象限分组
const groupedEntries = computed(() => {
  const groups: Record<string, WorkEntry[]> = {}
  for (const key of QUADRANT_KEYS) {
    groups[key] = []
  }
  for (const e of filteredEntries.value) {
    const key = getQuadrantKey(e.is_important === 1, e.is_urgent === 1)
    groups[key].push(e)
  }
  return QUADRANT_KEYS
    .filter((k) => groups[k].length > 0)
    .map((k) => ({ key: k, info: QUADRANT_MAP[k], entries: groups[k] }))
})

// 是否有选中的条目（用于展示）
const hasEntries = computed(() => filteredEntries.value.length > 0 || props.goals.length > 0)

// 是否有可导出的内容（小结不为空）
const hasExportContent = computed(() => summary.value.trim().length > 0)

// 生成导出 Markdown（仅保留本周小结）
const markdown = computed(() => {
  if (!summary.value.trim()) return ''
  return `# 工作周报（${props.weekLabel}）\n\n${summary.value.trim()}\n`
})

// 周五日期
const fridayStr = computed(() => dayjs(props.weekStart).add(4, 'day').format('YYYY.MM.DD'))

async function copyToClipboard() {
  try {
    await writeText(markdown.value)
    message.success('周报已复制到剪贴板')
  } catch {
    message.error('复制失败')
  }
}

async function exportFile() {
  try {
    const defaultName = `工作周报_${fridayStr.value}.md`
    const filePath = await save({
      defaultPath: defaultName,
      filters: [
        { name: 'Markdown', extensions: ['md'] },
        { name: '文本文件', extensions: ['txt'] },
      ],
    })
    if (!filePath) return
    await writeTextFile(filePath, markdown.value)
    message.success(`周报已导出到：${filePath}`)
  } catch (e) {
    console.error(e)
    message.error('导出失败')
  }
}
</script>

<template>
  <div class="report-preview">
    <div class="report-header">
      <h3>📊 工作周报（{{ weekLabel }}）</h3>
      <NSpace>
        <NButton size="small" @click="copyToClipboard" :disabled="!hasExportContent">📋 复制</NButton>
        <NButton size="small" @click="exportFile" :disabled="!hasExportContent">💾 导出</NButton>
      </NSpace>
    </div>

    <!-- 四象限过滤 -->
    <div class="filter-bar">
      <span class="filter-label">导出维度：</span>
      <button
        v-for="key in QUADRANT_KEYS"
        :key="key"
        :class="['filter-chip', { active: filterQuads[key] }]"
        :style="filterQuads[key]
          ? { background: QUADRANT_MAP[key].bgColor, borderColor: QUADRANT_MAP[key].borderColor }
          : {}"
        @click="toggleFilter(key)"
      >
        {{ QUADRANT_MAP[key].icon }} {{ QUADRANT_MAP[key].label }}
      </button>
    </div>

    <NEmpty
      v-if="!hasEntries"
      description="所选维度本周无记录"
      style="margin-top: 40px"
    />

    <NScrollbar v-else style="max-height: calc(100vh - 310px)">
      <!-- 本周目标 -->
      <div v-if="goals.length > 0" class="report-section">
        <h4 class="section-title">本周目标</h4>
        <ul class="goal-list">
          <li v-for="g in goals" :key="g.id">{{ g.content }}</li>
        </ul>
      </div>

      <!-- 按过滤后的象限展示 -->
      <div v-for="group in groupedEntries" :key="group.key" class="report-section">
        <h4 class="section-title" :style="{ color: group.info.borderColor }">
          {{ group.info.icon }} {{ group.info.label }}
        </h4>
        <div v-for="e in group.entries" :key="e.id" class="report-item">
          <span class="report-date">{{ dayjs(e.date).format('MM.DD') }}</span>
          <span v-if="e.project" class="report-project">【{{ e.project }}】</span>
          <span class="report-title">{{ e.title }}</span>
          <span class="report-status">[{{ STATUS_LABELS[e.status || 'in_progress'] }}]</span>
          <span v-if="e.content" class="report-content">：{{ e.content }}</span>
        </div>
      </div>

      <!-- 小结 -->
      <div class="report-section">
        <h4 class="section-title">本周小结</h4>
        <textarea
          v-model="summary"
          class="summary-input"
          placeholder="手动输入本周小结（可选）"
          rows="10"
        ></textarea>
      </div>
    </NScrollbar>
  </div>
</template>

<style scoped>
.report-preview {
  flex: 1;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #e8eaed;
  padding: 16px 20px;
  display: flex;
  flex-direction: column;
}

.report-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f2f5;
  flex-shrink: 0;
}

.report-header h3 {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

/* 过滤条 */
.filter-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 14px;
  flex-shrink: 0;
  flex-wrap: wrap;
}

.filter-label {
  font-size: 12px;
  color: #999;
  margin-right: 2px;
}

.filter-chip {
  padding: 3px 10px;
  border: 1px solid #ddd;
  border-radius: 14px;
  font-size: 12px;
  cursor: pointer;
  background: #f5f5f5;
  color: #999;
  transition: all 0.15s;
  white-space: nowrap;
}

.filter-chip:hover {
  border-color: #aaa;
}

.filter-chip.active {
  color: #333;
  font-weight: 500;
}

.report-section {
  margin-bottom: 16px;
}

.section-title {
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 6px;
  color: #333;
}

.goal-list {
  padding-left: 20px;
  font-size: 13px;
  color: #555;
  line-height: 1.8;
}

.report-item {
  font-size: 13px;
  color: #555;
  line-height: 1.8;
  padding: 2px 0;
}

.report-date {
  color: #999;
  margin-right: 4px;
}

.report-project {
  color: #2080f0;
  font-weight: 500;
}

.report-title {
  color: #333;
  font-weight: 500;
}

.report-content {
  color: #666;
}

.report-status {
  color: #999;
  font-size: 12px;
  margin: 0 2px;
}

.summary-input {
  width: 100%;
  border: 1px solid #e0e3e8;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 13px;
  font-family: inherit;
  resize: vertical;
  outline: none;
  transition: border-color 0.2s;
}

.summary-input:focus {
  border-color: #2080f0;
}
</style>
