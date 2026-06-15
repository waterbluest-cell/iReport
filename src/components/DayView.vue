<script setup lang="ts">
import { computed, reactive } from 'vue'
import { NButton, NTag, NEmpty, NPopconfirm, NScrollbar, NSpace, useMessage } from 'naive-ui'
import { writeText } from '@tauri-apps/plugin-clipboard-manager'
import { save } from '@tauri-apps/plugin-dialog'
import { writeTextFile } from '@tauri-apps/plugin-fs'
import { QUADRANT_MAP, QUADRANT_KEYS, getQuadrantKey, getQuadrantOrder } from '../utils/quadrant'
import { STATUS_LABELS, STATUS_COLORS, type WorkEntry } from '../db'

const props = defineProps<{
  entries: WorkEntry[]
  dateLabel: string
  filterProject?: string
}>()

const emit = defineEmits<{
  edit: [entry: WorkEntry]
  delete: [id: number]
  add: []
  aiGenerate: []
}>()

const message = useMessage()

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

// 按四象限分组（显示全部）
const groupedEntries = computed(() => {
  const groups: Record<string, WorkEntry[]> = {}
  for (const key of QUADRANT_KEYS) {
    groups[key] = []
  }
  for (const entry of props.entries) {
    const key = getQuadrantKey(entry.is_important === 1, entry.is_urgent === 1)
    groups[key].push(entry)
  }
  return QUADRANT_KEYS.filter((k) => groups[k].length > 0).map((k) => ({
    key: k,
    info: QUADRANT_MAP[k],
    entries: groups[k].sort((a, b) => getQuadrantOrder(a.is_important === 1, a.is_urgent === 1) -
      getQuadrantOrder(b.is_important === 1, b.is_urgent === 1)),
  }))
})

// 过滤后的条目（用于导出）
const filteredGroupedEntries = computed(() => {
  return QUADRANT_KEYS
    .filter((k) => filterQuads[k])
    .map((k) => {
      const filtered = props.entries.filter((e) => {
        return getQuadrantKey(e.is_important === 1, e.is_urgent === 1) === k
      })
      return { key: k, info: QUADRANT_MAP[k], entries: filtered }
    })
    .filter((g) => g.entries.length > 0)
})

// 日报 Markdown（按重要/紧急排序，不显示象限标签）
const dailyMarkdown = computed(() => {
  if (props.entries.length === 0) return ''
  let md = `# 工作日报（${props.dateLabel}）\n\n`

  // 按重要、紧急降序排列
  const sorted = [...props.entries]
    .filter((e) => {
      const key = getQuadrantKey(e.is_important === 1, e.is_urgent === 1)
      return filterQuads[key]
    })
    .sort((a, b) => getQuadrantOrder(a.is_important === 1, a.is_urgent === 1) -
      getQuadrantOrder(b.is_important === 1, b.is_urgent === 1))

  for (const e of sorted) {
    const st = STATUS_LABELS[e.status || 'in_progress']
    md += `- ${e.project ? `【${e.project}】` : ''}${e.title} [${st}]：${e.content}\n`
  }
  return md
})

const hasExportContent = computed(() => {
  return filteredGroupedEntries.value.some(g => g.entries.length > 0)
})

async function copyDaily() {
  try {
    await writeText(dailyMarkdown.value)
    message.success('日报已复制到剪贴板')
  } catch {
    message.error('复制失败')
  }
}

async function exportDaily() {
  try {
    const dateStr = props.entries[0]?.date || 'unknown'
    const defaultName = `工作日报_${dateStr}.md`
    const filePath = await save({
      defaultPath: defaultName,
      filters: [
        { name: 'Markdown', extensions: ['md'] },
        { name: '文本文件', extensions: ['txt'] },
      ],
    })
    if (!filePath) return
    await writeTextFile(filePath, dailyMarkdown.value)
    message.success(`日报已导出到：${filePath}`)
  } catch (e) {
    console.error(e)
    message.error('导出失败')
  }
}
</script>

<template>
  <div class="day-view">
    <div class="day-header">
      <div class="day-title-row">
        <h3 class="day-title">{{ dateLabel }}</h3>
        <span v-if="filterProject" class="filter-badge">
          🔍 筛选：{{ filterProject }}
        </span>
      </div>
      <NSpace>
        <NButton size="small" @click="copyDaily" :disabled="!hasExportContent">📋 复制</NButton>
        <NButton size="small" @click="exportDaily" :disabled="!hasExportContent">💾 导出</NButton>
        <NButton size="small" type="warning" @click="emit('aiGenerate')" ghost>🤖 AI 生成</NButton>
        <NButton type="primary" size="small" @click="emit('add')">+ 新增</NButton>
      </NSpace>
    </div>

    <!-- 导出维度过滤 -->
    <div v-if="entries.length > 0" class="filter-bar">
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

    <NEmpty v-if="entries.length === 0" description="暂无记录，点击新增" style="margin-top: 60px" />

    <NScrollbar v-else style="max-height: calc(100vh - 240px)">
      <div v-for="group in groupedEntries" :key="group.key" class="quadrant-group">
        <div class="quadrant-label" :style="{ color: group.info.borderColor }">
          {{ group.info.icon }} {{ group.info.label }}
        </div>
        <div
          v-for="entry in group.entries"
          :key="entry.id"
          class="entry-card"
          :style="{
            background: group.info.bgColor,
            borderLeft: `4px solid ${group.info.borderColor}`,
          }"
        >
          <div class="entry-body">
            <div class="entry-header">
              <span class="entry-title">{{ entry.title }}</span>
              <NTag
                v-if="entry.project"
                size="tiny"
                :bordered="false"
              >
                {{ entry.project }}
              </NTag>
              <NTag
                size="tiny"
                :bordered="false"
                :color="STATUS_COLORS[entry.status || 'in_progress']"
              >
                {{ STATUS_LABELS[entry.status || 'in_progress'] }}
              </NTag>
            </div>
            <div class="entry-content">{{ entry.content }}</div>
            <div v-if="entry.tags" class="entry-tags">
              <NTag
                v-for="tag in entry.tags.split(',').filter(Boolean)"
                :key="tag"
                size="tiny"
                :bordered="false"
                type="info"
              >
                {{ tag.trim() }}
              </NTag>
            </div>
          </div>
          <div class="entry-actions">
            <NButton text size="tiny" @click="emit('edit', entry)">编辑</NButton>
            <NPopconfirm @positive-click="() => entry.id && emit('delete', entry.id)">
              <template #trigger>
                <NButton text size="tiny" type="error">删除</NButton>
              </template>
              确认删除此条目？
            </NPopconfirm>
          </div>
        </div>
      </div>
    </NScrollbar>
  </div>
</template>

<style scoped>
.day-view {
  flex: 1;
  display: flex;
  flex-direction: column;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #e8eaed;
  padding: 16px 20px;
}

.day-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
  padding-bottom: 10px;
  border-bottom: 1px solid #f0f2f5;
  flex-shrink: 0;
}

.day-title-row {
  display: flex;
  align-items: center;
  gap: 10px;
}

.day-title {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.filter-badge {
  font-size: 12px;
  color: #2080f0;
  background: #e8f0fe;
  padding: 2px 10px;
  border-radius: 10px;
  font-weight: 500;
}

/* 过滤条 */
.filter-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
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

.quadrant-group {
  margin-bottom: 16px;
}

.quadrant-label {
  font-size: 13px;
  font-weight: 600;
  margin-bottom: 6px;
  padding-left: 2px;
}

.entry-card {
  border-radius: 8px;
  padding: 10px 14px;
  margin-bottom: 8px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  transition: box-shadow 0.15s;
}

.entry-card:hover {
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
}

.entry-body {
  flex: 1;
  min-width: 0;
}

.entry-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 4px;
}

.entry-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.entry-content {
  font-size: 13px;
  color: #555;
  line-height: 1.6;
  white-space: pre-wrap;
  word-break: break-word;
}

.entry-tags {
  display: flex;
  gap: 4px;
  margin-top: 6px;
  flex-wrap: wrap;
}

.entry-actions {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-left: 8px;
  flex-shrink: 0;
}
</style>
