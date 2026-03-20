use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkillTemplate {
    pub name: String,
    pub tool: String,
    pub path: String,
    pub description: Option<String>,
    pub created_at: u64,
    pub source_project: Option<String>,
}

/// Get the skill repository directory path
fn get_repo_dir() -> PathBuf {
    // Check if custom path is set in settings
    let settings = crate::core::settings::get_settings();
    if let Some(custom_path) = settings.skill_repo_path {
        if !custom_path.is_empty() {
            return PathBuf::from(custom_path);
        }
    }

    // Default path
    let app_data = std::env::var("APPDATA")
        .or_else(|_| std::env::var("HOME"))
        .unwrap_or_else(|_| ".".to_string());

    PathBuf::from(app_data)
        .join("project-skills-manager")
        .join("skill-repo")
}

/// Get all skills from repository, optionally filtered by tool
pub fn get_repo_skills(tool_filter: Option<&str>) -> Vec<SkillTemplate> {
    let repo_dir = get_repo_dir();
    let mut skills = Vec::new();

    if !repo_dir.exists() {
        return skills;
    }

    // Iterate through tool directories (claude, codebuddy, etc.)
    if let Ok(tool_entries) = fs::read_dir(&repo_dir) {
        for tool_entry in tool_entries.flatten() {
            let tool_path = tool_entry.path();
            if !tool_path.is_dir() {
                continue;
            }

            let tool_name = tool_path.file_name()
                .and_then(|n| n.to_str())
                .unwrap_or("")
                .to_string();

            // Filter by tool if specified
            if let Some(filter) = tool_filter {
                if tool_name != filter {
                    continue;
                }
            }

            // Iterate through skill directories
            if let Ok(skill_entries) = fs::read_dir(&tool_path) {
                for skill_entry in skill_entries.flatten() {
                    let skill_path = skill_entry.path();
                    if skill_path.is_dir() {
                        if let Some(skill) = parse_skill_dir(&skill_path, &tool_name) {
                            skills.push(skill);
                        }
                    }
                }
            }
        }
    }

    skills.sort_by(|a, b| b.created_at.cmp(&a.created_at));
    skills
}

fn parse_skill_dir(path: &PathBuf, tool: &str) -> Option<SkillTemplate> {
    let name = path.file_name()?.to_str()?.to_string();
    let path_str = path.to_string_lossy().to_string();

    let created_at = path
        .metadata()
        .ok()
        .and_then(|m| m.created().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0);

    // Read description from README.md or SKILL.md
    let description = fs::read_to_string(path.join("SKILL.md"))
        .or_else(|_| fs::read_to_string(path.join("README.md")))
        .ok()
        .and_then(|content| {
            content
                .lines()
                .next()
                .map(|line| line.trim_start_matches('#').trim().to_string())
        });

    // Read source project from metadata file
    let source_project = fs::read_to_string(path.join(".source"))
        .ok()
        .map(|s| s.trim().to_string());

    Some(SkillTemplate {
        name,
        tool: tool.to_string(),
        path: path_str,
        description,
        created_at,
        source_project,
    })
}

/// Add a skill to the repository
pub fn add_skill_to_repo(
    skill_path: &str,
    skill_name: &str,
    tool: &str,
    source_project: Option<&str>,
) -> Result<(), String> {
    let source = PathBuf::from(skill_path);
    if !source.exists() {
        return Err(format!("Skill path does not exist: {}", skill_path));
    }

    let repo_dir = get_repo_dir();
    let target_dir = repo_dir.join(tool).join(skill_name);

    // Create directory structure
    fs::create_dir_all(&target_dir)
        .map_err(|e| format!("Failed to create skill directory: {}", e))?;

    // Copy skill content
    if source.is_file() {
        let dest = target_dir.join(source.file_name().unwrap_or_default());
        fs::copy(&source, &dest)
            .map_err(|e| format!("Failed to copy skill file: {}", e))?;
    } else if source.is_dir() {
        copy_dir_all(&source, &target_dir)
            .map_err(|e| format!("Failed to copy skill directory: {}", e))?;
    }

    // Save source project info
    if let Some(project) = source_project {
        fs::write(target_dir.join(".source"), project)
            .map_err(|e| format!("Failed to write source info: {}", e))?;
    }

    Ok(())
}

/// Remove a skill from repository
pub fn remove_skill_from_repo(skill_name: &str, tool: &str) -> Result<(), String> {
    let repo_dir = get_repo_dir();
    let skill_dir = repo_dir.join(tool).join(skill_name);

    if !skill_dir.exists() {
        return Err(format!("Skill not found in repository: {}", skill_name));
    }

    fs::remove_dir_all(&skill_dir)
        .map_err(|e| format!("Failed to remove skill: {}", e))?;

    Ok(())
}

/// Apply a skill from repository to a project
pub fn apply_skill_to_project(
    skill_name: &str,
    tool: &str,
    project_path: &str,
) -> Result<(), String> {
    let repo_dir = get_repo_dir();
    let skill_dir = repo_dir.join(tool).join(skill_name);

    if !skill_dir.exists() {
        return Err(format!("Skill not found in repository: {}", skill_name));
    }

    // Determine target directory based on tool
    let skills_subdir = match tool {
        "claude" => ".claude/skills",
        "codebuddy" => ".codebuddy/skills",
        "cursor" => ".cursor/rules",
        "windsurf" => ".windsurf/rules",
        "qwen" => ".qwen/skills",
        _ => return Err(format!("Unknown tool: {}", tool)),
    };

    let project = PathBuf::from(project_path);
    if !project.exists() {
        return Err(format!("Project path does not exist: {}", project_path));
    }

    let target_dir = project.join(skills_subdir).join(skill_name);
    fs::create_dir_all(&target_dir)
        .map_err(|e| format!("Failed to create target directory: {}", e))?;

    // Copy skill to project
    copy_dir_all(&skill_dir, &target_dir)
        .map_err(|e| format!("Failed to apply skill: {}", e))?;

    Ok(())
}

fn copy_dir_all(src: &PathBuf, dst: &PathBuf) -> Result<(), String> {
    fs::create_dir_all(dst).map_err(|e| e.to_string())?;

    for entry in fs::read_dir(src).map_err(|e| e.to_string())? {
        let entry = entry.map_err(|e| e.to_string())?;
        let ty = entry.file_type().map_err(|e| e.to_string())?;
        let src_path = entry.path();
        let dst_path = dst.join(entry.file_name());

        // Skip hidden metadata files when copying to projects
        if entry.file_name() == ".source" {
            continue;
        }

        if ty.is_dir() {
            copy_dir_all(&src_path, &dst_path)?;
        } else {
            fs::copy(&src_path, &dst_path).map_err(|e| e.to_string())?;
        }
    }

    Ok(())
}

// Legacy functions for backward compatibility
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Template {
    pub name: String,
    pub path: String,
    pub description: Option<String>,
    pub created_at: u64,
}

pub fn get_templates() -> Vec<Template> {
    // Convert new skill repo to legacy template format
    let skills = get_repo_skills(None);
    skills.into_iter().map(|s| Template {
        name: format!("{} ({})", s.name, s.tool),
        path: s.path,
        description: s.description,
        created_at: s.created_at,
    }).collect()
}

pub fn create_template_from_skill(skill_path: &str, template_name: &str) -> Result<(), String> {
    // Use template_name as skill name, default tool to "claude"
    add_skill_to_repo(skill_path, template_name, "claude", None)
}

pub fn delete_template(template_name: &str) -> Result<(), String> {
    // Parse "skill_name (tool)" format
    if let Some(idx) = template_name.find(" (") {
        let name = &template_name[..idx];
        let tool = template_name[idx + 2..].trim_end_matches(')');
        remove_skill_from_repo(name, tool)
    } else {
        remove_skill_from_repo(template_name, "claude")
    }
}

pub fn apply_template_to_projects(
    template_name: &str,
    project_paths: &[String],
    tool: &str,
) -> Result<(), String> {
    for project_path in project_paths {
        apply_skill_to_project(template_name, tool, project_path)?;
    }
    Ok(())
}