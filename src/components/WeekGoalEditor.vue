<script setup lang="ts">
import { ref, watch } from 'vue'
import { NButton, NInput, NSpace, useMessage } from 'naive-ui'
import {
  getWeeklyGoals,
  addWeeklyGoal,
  deleteWeeklyGoal,
  clearWeeklyGoals,
  type WeeklyGoal,
} from '../db'

const props = defineProps<{
  weekStart: string
  weekLabel: string
}>()

const message = useMessage()
const goals = ref<WeeklyGoal[]>([])
const newGoal = ref('')
const loading = ref(false)

async function loadGoals() {
  loading.value = true
  try {
    goals.value = await getWeeklyGoals(props.weekStart)
  } finally {
    loading.value = false
  }
}

watch(
  () => props.weekStart,
  () => {
    newGoal.value = ''
    loadGoals()
  },
  { immediate: true }
)

async function handleAdd() {
  if (!newGoal.value.trim()) {
    message.warning('请输入目标内容')
    return
  }
  await addWeeklyGoal(props.weekStart, newGoal.value.trim())
  newGoal.value = ''
  await loadGoals()
}

async function handleDelete(id: number) {
  await deleteWeeklyGoal(id)
  await loadGoals()
}

async function handleClear() {
  await clearWeeklyGoals(props.weekStart)
  goals.value = []
}

defineExpose({ loadGoals })
</script>

<template>
  <div class="goal-editor">
    <div class="goal-header">
      <span class="goal-title">本周目标 · {{ weekLabel }}</span>
      <NButton text size="tiny" type="warning" @click="handleClear">清空</NButton>
    </div>
    <div v-if="goals.length > 0" class="goal-list">
      <div v-for="g in goals" :key="g.id" class="goal-item">
        <span class="goal-text">{{ g.content }}</span>
        <NButton text size="tiny" type="error" @click="handleDelete(g.id!)">×</NButton>
      </div>
    </div>
    <div v-else class="goal-empty">暂无目标</div>
    <NSpace class="goal-input-row">
      <NInput
        v-model:value="newGoal"
        placeholder="添加本周目标..."
        size="small"
        style="flex: 1"
        @keyup.enter="handleAdd"
      />
      <NButton size="small" type="primary" ghost @click="handleAdd">添加</NButton>
    </NSpace>
  </div>
</template>

<style scoped>
.goal-editor {
  background: #fafbfc;
  border: 1px solid #e8eaed;
  border-radius: 8px;
  padding: 12px 14px;
  margin-bottom: 16px;
}

.goal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.goal-title {
  font-size: 13px;
  font-weight: 600;
  color: #666;
}

.goal-list {
  margin-bottom: 8px;
}

.goal-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px;
  background: #fff;
  border-radius: 4px;
  margin-bottom: 4px;
  font-size: 13px;
}

.goal-text {
  color: #333;
}

.goal-empty {
  font-size: 12px;
  color: #aaa;
  margin-bottom: 8px;
}

.goal-input-row {
  width: 100%;
}
</style>
