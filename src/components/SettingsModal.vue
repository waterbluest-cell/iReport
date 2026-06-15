<script setup lang="ts">
import { ref, watch } from 'vue'
import {
  NModal,
  NForm,
  NFormItem,
  NInput,
  NButton,
  NSpace,
  NTabPane,
  NTabs,
  useMessage,
} from 'naive-ui'
import { getSetting, setSetting } from '../db'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  close: []
}>()

const message = useMessage()

const apiBaseUrl = ref('')
const apiKey = ref('')
const apiModel = ref('')
const weekReportTemplate = ref('')
const loading = ref(false)

// 默认周报模板
const DEFAULT_WEEKLY_TEMPLATE = `你是一个工作周报助手。请根据本周（{weekLabel}）的工作记录，生成一段200字以内的本周工作总结。
要求：
1. 按项目或主题分类总结
2. 突出重要和紧急事项的进展
3. 如有本周内完成的项目，特别注明
4. 语言简洁专业
5. 只输出总结内容，不要标题`

watch(
  () => props.visible,
  async (val) => {
    if (val) {
      loading.value = true
      try {
        apiBaseUrl.value = await getSetting('api_base_url')
        apiKey.value = await getSetting('api_key')
        apiModel.value = await getSetting('api_model')
        weekReportTemplate.value = await getSetting('weekly_report_template')
      } finally {
        loading.value = false
      }
    }
  }
)

async function handleSave() {
  try {
    await setSetting('api_base_url', apiBaseUrl.value.trim())
    await setSetting('api_key', apiKey.value.trim())
    await setSetting('api_model', apiModel.value.trim())
    await setSetting('weekly_report_template', weekReportTemplate.value)
    message.success('设置已保存')
    emit('close')
  } catch (e) {
    console.error(e)
    message.error('保存失败')
  }
}

function restoreDefaultTemplate() {
  weekReportTemplate.value = DEFAULT_WEEKLY_TEMPLATE
}
</script>

<template>
  <NModal
    :show="visible"
    preset="card"
    title="⚙️ 设置"
    style="width: 560px"
    @close="emit('close')"
  >
    <NTabs type="segment" animated>
      <NTabPane name="api" tab="API 配置">
        <NForm label-placement="left" label-width="100" size="medium" style="margin-top: 12px">
          <NFormItem label="API 地址">
            <NInput
              v-model:value="apiBaseUrl"
              placeholder="https://api.deepseek.com/v1"
            />
          </NFormItem>
          <NFormItem label="API Key">
            <NInput
              v-model:value="apiKey"
              type="password"
              show-password-on="click"
              placeholder="sk-xxxx"
            />
          </NFormItem>
          <NFormItem label="模型名称">
            <NInput
              v-model:value="apiModel"
              placeholder="deepseek-chat"
            />
          </NFormItem>
        </NForm>
      </NTabPane>

      <NTabPane name="template" tab="周报模板">
        <div style="margin-top: 12px">
          <div style="margin-bottom: 8px; font-size: 12px; color: #999">
            AI 生成周报时优先使用此模板。可用变量：<code>{weekLabel}</code> = 周日期范围。
            留空则使用默认模板。
          </div>
          <NInput
            v-model:value="weekReportTemplate"
            type="textarea"
            placeholder="输入自定义周报模板..."
            :autosize="{ minRows: 10, maxRows: 18 }"
          />
          <NButton
            size="tiny"
            style="margin-top: 8px"
            @click="restoreDefaultTemplate"
          >
            恢复默认模板
          </NButton>
        </div>
      </NTabPane>
    </NTabs>

    <template #footer>
      <NSpace justify="end">
        <NButton @click="emit('close')">取消</NButton>
        <NButton type="primary" @click="handleSave">保存</NButton>
      </NSpace>
    </template>
  </NModal>
</template>
