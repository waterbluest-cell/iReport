import { defineStore } from 'pinia'
import { ref } from 'vue'
import { getProjects, addProject, deleteProject, type Project } from '../db'

export const useProjectStore = defineStore('project', () => {
  const projects = ref<Project[]>([])
  const loading = ref(false)

  async function loadProjects() {
    loading.value = true
    try {
      projects.value = await getProjects()
    } finally {
      loading.value = false
    }
  }

  async function createProject(name: string, color?: string) {
    const id = await addProject(name, color || '#2080f0')
    await loadProjects()
    return id
  }

  async function removeProject(id: number) {
    await deleteProject(id)
    await loadProjects()
  }

  return {
    projects,
    loading,
    loadProjects,
    createProject,
    removeProject,
  }
})
