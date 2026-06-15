<script setup lang="ts">
import { ref, watch, computed } from 'vue'
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NDatePicker,
  NSelect,
  NSwitch,
  NButton,
  NSpace,
  NTag,
  NRadioGroup,
  NRadio,
  useMessage,
} from 'naive-ui'
import { useProjectStore } from '../stores/project'
import { STATUS_LABELS, type EntryStatus } from '../db'

const props = defineProps<{
  visible: boolean
  editingEntry?: {
    id?: number
    date: string
    project: string
    title: string
    content: string
    is_important: number
    is_urgent: number
    status: EntryStatus
    tags: string
  } | null
}>()

const emit = defineEmits<{
  close: []
  save: [entry: {
    date: string
    project: string
    title: string
    content: string
    is_important: number
    is_urgent: number
    status: EntryStatus
    tags: string
  }]
}>()

const message = useMessage()
const projectStore = useProjectStore()

const date = ref<number>(Date.now())
const project = ref('')
const title = ref('')
const content = ref('')
const isImportant = ref(false)
const isUrgent = ref(false)
const status = ref<EntryStatus>('in_progress')
const tags = ref('')

const isEditing = computed(() => !!props.editingEntry?.id)

// 状态选项
const statusOptions = Object.entries(STATUS_LABELS).map(([value, label]) => ({
  value,
  label,
}))

function formatDate(ts: number): string {
  const d = new Date(ts)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

watch(
  () => props.visible,
  (val) => {
    if (val) {
      if (props.editingEntry) {
        date.value = new Date(props.editingEntry.date).getTime()
        project.value = props.editingEntry.project
        title.value = props.editingEntry.title
        content.value = props.editingEntry.content
        isImportant.value = props.editingEntry.is_important === 1
        isUrgent.value = props.editingEntry.is_urgent === 1
        status.value = props.editingEntry.status || 'in_progress'
        tags.value = props.editingEntry.tags
      } else {
        resetForm()
      }
    }
  }
)

function resetForm() {
  date.value = Date.now()
  project.value = ''
  title.value = ''
  content.value = ''
  isImportant.value = false
  isUrgent.value = false
  status.value = 'in_progress'
  tags.value = ''
}

function handleSave() {
  if (!title.value.trim()) {
    message.warning('请输入标题')
    return
  }
  if (!content.value.trim()) {
    message.warning('请输入内容')
    return
  }
  emit('save', {
    date: formatDate(date.value),
    project: project.value,
    title: title.value.trim(),
    content: content.value.trim(),
    is_important: isImportant.value ? 1 : 0,
    is_urgent: isUrgent.value ? 1 : 0,
    status: status.value,
    tags: tags.value,
  })
  resetForm()
}

const quadrantLabel = computed(() => {
  if (isImportant.value && isUrgent.value) return '重要且紧急'
  if (isImportant.value && !isUrgent.value) return '重要不紧急'
  if (!isImportant.value && isUrgent.value) return '不重要紧急'
  return '不重要不紧急'
})

const quadrantColor = computed(() => {
  if (isImportant.value && isUrgent.value) return '#E88B8B'
  if (isImportant.value && !isUrgent.value) return '#D4A843'
  if (!isImportant.value && isUrgent.value) return '#7BAEE0'
  return '#C0C0C0'
})

const projectOptions = computed(() =>
  projectStore.projects.map((p) => ({ label: p.name, value: p.name }))
)
</script>

<template>
  <NModal
    :show="visible"
    :mask-closable="false"
    preset="card"
    :title="isEditing ? '编辑日报条目' : '新增日报条目'"
    style="width: 560px"
    @close="emit('close')"
  >
    <NForm label-placement="left" label-width="80" size="medium">
      <NFormItem label="日期">
        <NDatePicker v-model:value="date" type="date" clearable />
      </NFormItem>

      <NFormItem label="项目">
        <NSelect
          v-model:value="project"
          :options="projectOptions"
          placeholder="选择或输入项目名称"
          filterable
          tag
        />
      </NFormItem>

      <NFormItem label="标题">
        <NInput v-model:value="title" placeholder="条目标题" />
      </NFormItem>

      <NFormItem label="重要程度">
        <NSpace align="center">
          <NSwitch v-model:value="isImportant" />
          <span style="margin-right: 12px">重要</span>
          <NSwitch v-model:value="isUrgent" />
          <span>紧急</span>
          <NTag :color="{ color: quadrantColor, textColor: '#333' }" size="small">
            {{ quadrantLabel }}
          </NTag>
        </NSpace>
      </NFormItem>

      <NFormItem label="状态">
        <NRadioGroup v-model:value="status" name="status">
          <NSpace>
            <NRadio v-for="opt in statusOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </NRadio>
          </NSpace>
        </NRadioGroup>
      </NFormItem>

      <NFormItem label="内容">
        <NInput
          v-model:value="content"
          type="textarea"
          placeholder="工作内容描述..."
          :autosize="{ minRows: 3, maxRows: 8 }"
        />
      </NFormItem>

      <NFormItem label="标签">
        <NInput v-model:value="tags" placeholder="逗号分隔，如：客户接待,合同" />
      </NFormItem>
    </NForm>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('close')">取消</NButton>
        <NButton type="primary" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
