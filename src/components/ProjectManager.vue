<script setup lang="ts">
import { ref } from 'vue'
import {
  NModal,
  NButton,
  NInput,
  NSpace,
  NPopconfirm,
  NEmpty,
  NScrollbar,
  useMessage,
} from 'naive-ui'
import { useProjectStore } from '../stores/project'

defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const message = useMessage()
const projectStore = useProjectStore()

const newName = ref('')
const newColor = ref('#2080f0')

// 预设色块
const presetColors = [
  '#2080f0', '#1890ff', '#4096ff', '#1677ff',
  '#e74c3c', '#e67e22', '#f39c12', '#27ae60',
  '#16a085', '#8e44ad', '#9b59b6', '#2c3e50',
  '#1abc9c', '#3498db', '#95a5a6', '#7f8c8d',
  '#d35400', '#c0392b', '#2980b9', '#00b894',
]

async function handleAdd() {
  if (!newName.value.trim()) {
    message.warning('请输入项目名称')
    return
  }
  await projectStore.createProject(newName.value.trim(), newColor.value)
  newName.value = ''
  newColor.value = '#2080f0'
  message.success('添加成功')
}

async function handleDelete(id: number) {
  await projectStore.removeProject(id)
  message.success('已删除')
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="项目管理"
    style="width: 480px"
    @close="emit('close')"
  >
    <div class="manager-body">
      <!-- 已有项目清单 -->
      <div class="section">
        <div class="section-header">
          <span class="section-title">已有项目（{{ projectStore.projects.length }}）</span>
        </div>

        <NEmpty
          v-if="projectStore.projects.length === 0"
          description="暂无项目，请在下方添加"
          style="padding: 24px 0"
        />

        <NScrollbar v-else style="max-height: 180px">
          <div class="project-list">
            <div
              v-for="p in projectStore.projects"
              :key="p.id"
              class="project-row"
            >
              <div class="project-info">
                <span
                  class="project-swatch"
                  :style="{ background: p.color }"
                ></span>
                <span class="project-name">{{ p.name }}</span>
                <span class="project-color-code">{{ p.color }}</span>
              </div>
              <NPopconfirm @positive-click="() => handleDelete(p.id!)">
                <template #trigger>
                  <NButton text size="tiny" type="error" class="delete-btn">删除</NButton>
                </template>
                确认删除项目"{{ p.name }}"？
              </NPopconfirm>
            </div>
          </div>
        </NScrollbar>
      </div>

      <!-- 添加新项目 -->
      <div class="section add-section">
        <div class="section-header">
          <span class="section-title">添加新项目</span>
        </div>
        <NSpace vertical style="width: 100%">
          <NInput v-model:value="newName" placeholder="输入项目名称" size="small" />
          <div class="color-section">
            <span class="color-label">选择颜色：</span>
            <div class="color-swatches">
              <button
                v-for="c in presetColors"
                :key="c"
                :class="['color-swatch', { active: newColor === c }]"
                :style="{ background: c }"
                :title="c"
                @click="newColor = c"
              ></button>
            </div>
            <div class="selected-color">
              <span class="color-dot-sm" :style="{ background: newColor }"></span>
              <span class="color-hex">{{ newColor }}</span>
            </div>
          </div>
          <NButton type="primary" size="small" block @click="handleAdd">确认添加</NButton>
        </NSpace>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.manager-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.section {
  padding: 4px 0;
}

.section-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.section-title {
  font-size: 13px;
  font-weight: 600;
  color: #666;
}

/* 已有项目清单 */
.project-list {
  display: flex;
  flex-direction: column;
}

.project-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 10px;
  border-radius: 6px;
  transition: background 0.15s;
  border-bottom: 1px solid #f5f5f5;
}

.project-row:last-child {
  border-bottom: none;
}

.project-row:hover {
  background: #fafbfc;
}

.project-row:hover .delete-btn {
  opacity: 1;
}

.delete-btn {
  opacity: 0;
  transition: opacity 0.15s;
}

.project-info {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.project-swatch {
  width: 28px;
  height: 28px;
  border-radius: 6px;
  flex-shrink: 0;
  border: 1px solid rgba(0, 0, 0, 0.1);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.project-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.project-color-code {
  font-size: 11px;
  font-family: monospace;
  color: #bbb;
}

/* 添加区域 */
.add-section {
  border-top: 1px solid #e8eaed;
  padding-top: 14px;
  margin-top: 4px;
}

.color-section {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.color-label {
  font-size: 12px;
  color: #666;
}

.color-swatches {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.color-swatch {
  width: 26px;
  height: 26px;
  border-radius: 5px;
  border: 2px solid transparent;
  cursor: pointer;
  transition: transform 0.15s, border-color 0.15s;
  padding: 0;
}

.color-swatch:hover {
  transform: scale(1.15);
}

.color-swatch.active {
  border-color: #333;
  transform: scale(1.2);
}

.selected-color {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: #999;
}

.color-dot-sm {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  display: inline-block;
  border: 1px solid rgba(0, 0, 0, 0.1);
}

.color-hex {
  font-family: monospace;
}
</style>
