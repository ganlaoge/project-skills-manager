import { invoke } from "@tauri-apps/api/core";

// Types
export interface ScannedProject {
  path: string;
  name: string;
  tools: ToolInfo[];
  skills: ProjectSkill[];
}

export interface ToolInfo {
  key: string;
  skillsDir: string;
}

export interface ProjectSkill {
  name: string;
  path: string;
  tool: string;
  description: string | null;
  lastModified: number;
}

export interface SkillTemplate {
  name: string;
  tool: string;
  path: string;
  description: string | null;
  createdAt: number;
  sourceProject: string | null;
}

export interface Template {
  name: string;
  path: string;
  description: string | null;
  createdAt: number;
}

export interface Settings {
  scanDepth: number;
  excludeDirs: string[];
  skillRepoPath: string | null;
}

// API Functions
export const scanProjects = (rootPath: string, maxDepth: number) =>
  invoke<ScannedProject[]>("scan_projects", { rootPath, maxDepth });

export const getProjectSkills = (projectPath: string) =>
  invoke<ProjectSkill[]>("get_project_skills", { projectPath });

export const getSkillContent = (skillPath: string) =>
  invoke<string | null>("get_skill_content", { skillPath });

export const getRepoSkills = (tool?: string) =>
  invoke<SkillTemplate[]>("get_repo_skills", { tool: tool || null });

export const addSkillToRepo = (
  skillPath: string,
  skillName: string,
  tool: string,
  sourceProject?: string
) =>
  invoke<void>("add_skill_to_repo", {
    skillPath,
    skillName,
    tool,
    sourceProject: sourceProject || null,
  });

export const removeSkillFromRepo = (skillName: string, tool: string) =>
  invoke<void>("remove_skill_from_repo", { skillName, tool });

export const deleteProjectSkill = (skillPath: string) =>
  invoke<void>("delete_project_skill", { skillPath });

export const checkSkillInProjects = (skillName: string, tool: string) =>
  invoke<string[]>("check_skill_in_projects", { skillName, tool });

export const applySkillToProject = (
  skillName: string,
  tool: string,
  projectPath: string
) =>
  invoke<void>("apply_skill_to_project", { skillName, tool, projectPath });

export const getTemplates = () => invoke<Template[]>("get_templates");

export const deleteTemplate = (templateName: string) =>
  invoke<void>("delete_template", { templateName });

export const getSettings = () => invoke<Settings>("get_settings");

export const saveSettings = (settings: Settings) =>
  invoke<void>("save_settings", { settings });

export const selectDirectory = () => invoke<string | null>("select_directory");

export const openFolder = (path: string) => invoke<void>("open_folder", { path });