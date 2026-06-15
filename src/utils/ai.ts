import { getApiConfig } from '../db'

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

// OpenAI 兼容的 API 调用
export async function callLLM(messages: ChatMessage[]): Promise<string> {
  const config = await getApiConfig()

  if (!config.key) {
    throw new Error('请先在设置中配置 API Key')
  }

  const url = `${config.baseUrl.replace(/\/$/, '')}/chat/completions`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${config.key}`,
    },
    body: JSON.stringify({
      model: config.model || 'deepseek-chat',
      messages,
      temperature: 0.7,
      max_tokens: 4096,
    }),
  })

  if (!response.ok) {
    const errText = await response.text()
    throw new Error(`API 调用失败 (${response.status}): ${errText}`)
  }

  const data = await response.json()
  return data.choices?.[0]?.message?.content || ''
}

export interface EntryContext {
  date: string
  project: string
  title: string
  content: string
  is_important: number
  is_urgent: number
  status: string
}

// 从近期条目中提取每个项目的最新进展
// - 有项目名的条目：按项目分组，取每个项目的最新一条
// - 无项目名的条目：每条独立保留（它们是独立任务，不应被合并）
// - 排除 status 为 completed/terminated 的条目（对应项目已结束）
export function getActiveProjectsLatest(entries: EntryContext[]): EntryContext[] {
  const projectLatest: Record<string, EntryContext> = {}
  const noProjectEntries: EntryContext[] = []

  console.log(`[getActiveProjectsLatest] 输入 ${entries.length} 条记录`)

  for (const e of entries) {
    if (e.project) {
      // 有项目名：按项目分组，取最新
      if (!projectLatest[e.project] || e.date > projectLatest[e.project].date) {
        projectLatest[e.project] = e
      }
    } else {
      // 无项目名：每条独立保留
      noProjectEntries.push(e)
    }
  }

  const projectKeys = Object.keys(projectLatest)
  console.log(`[getActiveProjectsLatest] 按项目分组: ${projectKeys.length} 个活跃项目`, projectKeys)
  console.log(`[getActiveProjectsLatest] 无项目条目: ${noProjectEntries.length} 条`)

  // 合并：有项目名的最新条目 + 无项目名的独立条目
  const all = [
    ...Object.values(projectLatest),
    ...noProjectEntries,
  ]

  // 排除已完成/已终止的条目
  const result = all.filter(
    (e) => e.status !== 'completed' && e.status !== 'terminated'
  )

  const filtered = all.length - result.length
  if (filtered > 0) {
    console.log(`[getActiveProjectsLatest] 过滤掉 ${filtered} 条已完成/终止的条目`)
  }
  console.log(`[getActiveProjectsLatest] 最终输出 ${result.length} 条`)

  return result
}

// 过滤：移除在本周之前就已结束的项目条目
// 某项目在 weekStart 之前的最新条目状态是 completed/terminated → 剔除
export function filterEndedProjects(
  entries: EntryContext[],
  weekStart: string
): EntryContext[] {
  // 找到每个项目在 weekStart 之前的最新条目状态
  const projectLatestBefore: Record<string, EntryContext> = {}
  const noProjectEnded = new Set<string>() // 用条目 id 追踪已完成的无项目条目
  for (const e of entries) {
    if (e.date >= weekStart) continue
    if (e.project) {
      if (!projectLatestBefore[e.project] || e.date > projectLatestBefore[e.project].date) {
        projectLatestBefore[e.project] = e
      }
    } else {
      // 无项目名条目：如果已完成/终止，单独标记
      if (e.status === 'completed' || e.status === 'terminated') {
        noProjectEnded.add(e.title + e.date)
      }
    }
  }

  // 在本周之前已结束的项目
  const endedProjects = new Set<string>()
  for (const [key, e] of Object.entries(projectLatestBefore)) {
    if (e.status === 'completed' || e.status === 'terminated') {
      endedProjects.add(key)
    }
  }

  if (endedProjects.size === 0 && noProjectEnded.size === 0) return entries

  // 过滤掉已结束项目的条目（无项目名条目用 key 匹配）
  return entries.filter((e) => {
    if (e.date >= weekStart) return true
    if (e.project) return !endedProjects.has(e.project)
    return !noProjectEnded.has(e.title + e.date)
  })
}

// 生成日报草稿（按项目追溯最近进展，不限于前一天）
export async function generateDailyDraft(
  recentEntries: EntryContext[],
  todayDate: string
): Promise<string> {
  const activeLatest = getActiveProjectsLatest(recentEntries)

  if (activeLatest.length === 0) {
    return '近期暂无活跃项目的记录，无法生成建议。'
  }

  const contextSummary = activeLatest
    .map(
      (e) =>
        `- ${e.project ? `【${e.project}】` : ''}${e.title}：${e.content}` +
        ` [${e.is_important ? '重要' : ''}${e.is_urgent ? '紧急' : ''}] [状态:${e.status}] [日期:${e.date}]`
    )
    .join('\n')

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: `你是一个工作日报助手。根据以下各项目的最新进展，为今天（${todayDate}）生成工作日报草稿。
重要规则：
1. 每个活跃项目最多生成一条，不要为同一项目生成多条
2. 只考虑活跃项目（进行中或挂起），已结束的项目（完成/终止）不要生成
3. 无项目名的独立任务，每条只生成一次
格式要求：每条一行，格式为 "项目名|标题|内容|是否重要(0/1)|是否紧急(0/1)"
项目名必须与上下文中的项目名保持一致。
只输出条目行，不要输出任何解释或额外文字。`,
    },
    {
      role: 'user',
      content: `各项目最新进展（按项目追溯）：\n${contextSummary}\n\n请为今天（${todayDate}）生成合理的工作日报草稿。`,
    },
  ]

  return callLLM(messages)
}

// 从 AI 返回文本解析日报条目
export function parseDailyDraft(text: string): Array<{
  project: string
  title: string
  content: string
  is_important: number
  is_urgent: number
}> {
  const entries: Array<{
    project: string
    title: string
    content: string
    is_important: number
    is_urgent: number
  }> = []

  const lines = text.trim().split('\n')
  for (const line of lines) {
    const trimmed = line.replace(/^[-\d.]+\s*/, '').trim()
    if (!trimmed || trimmed.includes('无法生成') || trimmed.includes('暂无')) continue

    const parts = trimmed.split('|').map((s) => s.trim())
    if (parts.length >= 3) {
      entries.push({
        project: parts[0] || '',
        title: parts[1] || parts[0],
        content: parts[2] || '',
        is_important: parseInt(parts[3]) || 0,
        is_urgent: parseInt(parts[4]) || 0,
      })
    } else if (trimmed.length > 2) {
      entries.push({
        project: '',
        title: trimmed.slice(0, 30),
        content: trimmed,
        is_important: 0,
        is_urgent: 0,
      })
    }
  }

  return entries
}

// 默认周报模板
export const DEFAULT_WEEKLY_TEMPLATE = `你是一个工作周报助手。请根据本周（{weekLabel}）的工作记录，生成一段200字以内的本周工作总结。
要求：
1. 按项目或主题分类总结
2. 突出重要和紧急事项的进展
3. 如有本周内完成的项目，特别注明
4. 语言简洁专业
5. 只输出总结内容，不要标题`

// 生成周报小结（仅包含活跃项目 + 本周内结束的项目）
// template: 自定义系统提示模板，支持 {weekLabel} 变量；传空则使用默认模板
export async function generateWeeklySummary(
  allEntries: EntryContext[],
  weekLabel: string,
  weekStart: string,
  template?: string
): Promise<string> {
  // 过滤掉在本周之前已结束的项目
  const activeEntries = filterEndedProjects(allEntries, weekStart)

  if (activeEntries.length === 0) {
    return '本周暂无活跃项目的记录。'
  }

  const entryText = activeEntries
    .map(
      (e) =>
        `- ${e.date} ${e.project ? `【${e.project}】` : ''}${e.title}：${e.content}` +
        ` [${e.is_important ? '重要' : ''}${e.is_urgent ? '紧急' : ''}] [${e.status}]`
    )
    .join('\n')

  // 使用自定义模板（如有），否则用默认模板；替换 {weekLabel} 变量
  const rawTemplate = (template && template.trim()) || DEFAULT_WEEKLY_TEMPLATE
  const systemPrompt = rawTemplate.replace(/\{weekLabel\}/g, weekLabel)

  const messages: ChatMessage[] = [
    {
      role: 'system',
      content: systemPrompt,
    },
    {
      role: 'user',
      content: `本周（${weekLabel}）工作记录：\n${entryText}\n\n请生成本周工作总结。`,
    },
  ]

  return callLLM(messages)
}
