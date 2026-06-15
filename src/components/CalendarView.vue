<script setup lang="ts">
import { computed } from 'vue'
import dayjs from 'dayjs'

const props = defineProps<{
  year: number
  month: number
  markedDates: Set<string>
  selectedDate: string
}>()

const emit = defineEmits<{
  selectDate: [date: string]
  changeMonth: [year: number, month: number]
}>()

const weekDays = ['一', '二', '三', '四', '五', '六', '日']

interface CalendarDay {
  date: string
  day: number
  isCurrentMonth: boolean
  isToday: boolean
  isSelected: boolean
  hasRecord: boolean
}

const calendarDays = computed<CalendarDay[]>(() => {
  const year = props.year
  const month = props.month
  const firstDay = dayjs(`${year}-${String(month).padStart(2, '0')}-01`)
  const startDay = firstDay.subtract(firstDay.day() === 0 ? 6 : firstDay.day() - 1, 'day')
  const today = dayjs().format('YYYY-MM-DD')

  const days: CalendarDay[] = []
  for (let i = 0; i < 42; i++) {
    const d = startDay.add(i, 'day')
    days.push({
      date: d.format('YYYY-MM-DD'),
      day: d.date(),
      isCurrentMonth: d.month() + 1 === month,
      isToday: d.format('YYYY-MM-DD') === today,
      isSelected: d.format('YYYY-MM-DD') === props.selectedDate,
      hasRecord: props.markedDates.has(d.format('YYYY-MM-DD')),
    })
  }
  return days
})

function prevMonth() {
  let year = props.year
  let month = props.month - 1
  if (month < 1) {
    month = 12
    year--
  }
  emit('changeMonth', year, month)
}

function nextMonth() {
  let year = props.year
  let month = props.month + 1
  if (month > 12) {
    month = 1
    year++
  }
  emit('changeMonth', year, month)
}
</script>

<template>
  <div class="calendar">
    <div class="calendar-header">
      <button class="nav-btn" @click="prevMonth">‹</button>
      <span class="month-label">{{ year }}年{{ month }}月</span>
      <button class="nav-btn" @click="nextMonth">›</button>
    </div>
    <div class="weekday-row">
      <span v-for="wd in weekDays" :key="wd" class="weekday">{{ wd }}</span>
    </div>
    <div class="days-grid">
      <div
        v-for="d in calendarDays"
        :key="d.date"
        :class="[
          'day-cell',
          {
            'other-month': !d.isCurrentMonth,
            today: d.isToday,
            selected: d.isSelected,
          },
        ]"
        @click="emit('selectDate', d.date)"
      >
        <span class="day-num">{{ d.day }}</span>
        <span v-if="d.hasRecord" class="dot"></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.calendar {
  width: 280px;
  padding: 12px;
  background: #fff;
  border-radius: 10px;
  border: 1px solid #e8eaed;
  user-select: none;
  flex-shrink: 0;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 8px;
}

.month-label {
  font-size: 15px;
  font-weight: 600;
  color: #333;
}

.nav-btn {
  width: 28px;
  height: 28px;
  border: none;
  background: #f0f2f5;
  border-radius: 6px;
  font-size: 18px;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #666;
  transition: background 0.2s;
}

.nav-btn:hover {
  background: #e0e3e8;
}

.weekday-row {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  text-align: center;
  margin-bottom: 4px;
}

.weekday {
  font-size: 12px;
  color: #999;
  padding: 4px 0;
}

.days-grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}

.day-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 36px;
  border-radius: 6px;
  cursor: pointer;
  transition: background 0.15s;
  position: relative;
}

.day-cell:hover {
  background: #f0f2f5;
}

.day-cell.other-month .day-num {
  color: #ccc;
}

.day-cell.today {
  background: #e8f0fe;
}

.day-cell.selected {
  background: #2080f0;
}

.day-cell.selected .day-num {
  color: #fff;
  font-weight: 600;
}

.day-cell.selected.today {
  background: #2080f0;
}

.day-num {
  font-size: 13px;
  color: #333;
}

.dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #f56c6c;
  position: absolute;
  bottom: 3px;
}

.day-cell.selected .dot {
  background: #fff;
}
</style>
