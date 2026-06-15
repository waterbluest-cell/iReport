<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { NConfigProvider, NMessageProvider, NDialogProvider, NButton, zhCN, dateZhCN } from 'naive-ui'
import JournalView from './views/JournalView.vue'
import ReportView from './views/ReportView.vue'
import SettingsModal from './components/SettingsModal.vue'
import { useJournalStore } from './stores/journal'
import { useProjectStore } from './stores/project'

const activeTab = ref<'journal' | 'report'>('journal')
const showSettings = ref(false)
const journalStore = useJournalStore()
const projectStore = useProjectStore()

onMounted(async () => {
  await journalStore.refreshCurrentView()
  await projectStore.loadProjects()
})
</script>

<template>
  <NConfigProvider :locale="zhCN" :date-locale="dateZhCN">
    <NMessageProvider>
      <NDialogProvider>
        <div class="app-container">
          <header class="app-header">
            <h1 class="app-title">iReport</h1>
            <div class="header-right">
              <div class="tab-switch">
                <button
                  :class="['tab-btn', { active: activeTab === 'journal' }]"
                  @click="activeTab = 'journal'"
                >
                  📋 日报
                </button>
                <button
                  :class="['tab-btn', { active: activeTab === 'report' }]"
                  @click="activeTab = 'report'"
                >
                  📊 周报
                </button>
              </div>
              <NButton text size="small" style="font-size:18px" @click="showSettings = true" title="API 设置">
                ⚙️
              </NButton>
            </div>
          </header>
          <main class="app-main">
            <JournalView v-if="activeTab === 'journal'" />
            <ReportView v-else />
          </main>
        </div>

        <!-- 设置弹窗 -->
        <SettingsModal :visible="showSettings" @close="showSettings = false" />
      </NDialogProvider>
    </NMessageProvider>
  </NConfigProvider>
</template>

<style scoped>
.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}

.app-container {
  display: flex;
  flex-direction: column;
  height: 100vh;
  background: #f5f7fa;
}

.app-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  height: 56px;
  background: #fff;
  border-bottom: 1px solid #e8eaed;
  flex-shrink: 0;
}

.app-title {
  font-size: 18px;
  font-weight: 600;
  color: #1a1a2e;
  user-select: none;
}

.tab-switch {
  display: flex;
  gap: 4px;
  background: #f0f2f5;
  border-radius: 8px;
  padding: 3px;
}

.tab-btn {
  padding: 6px 16px;
  border: none;
  background: transparent;
  border-radius: 6px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  color: #666;
}

.tab-btn:hover {
  color: #333;
}

.tab-btn.active {
  background: #fff;
  color: #2080f0;
  font-weight: 500;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
}

.app-main {
  flex: 1;
  overflow: hidden;
}
</style>
