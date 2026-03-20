use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs;
use std::path::Path;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ToolInfo {
    pub key: String,
    pub skills_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectSkill {
    pub name: String,
    pub path: String,
    pub tool: String,
    pub description: Option<String>,
    pub last_modified: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ScannedProject {
    pub path: String,
    pub name: String,
    pub tools: Vec<ToolInfo>,
    pub skills: Vec<ProjectSkill>,
}

/// Known tools and their skills directory names
const KNOWN_TOOLS: &[(&str, &str)] = &[
    ("claude", ".claude/skills"),
    ("codebuddy", ".codebuddy/skills"),
    ("cursor", ".cursor/rules"),
    ("windsurf", ".windsurf/rules"),
    ("qwen", ".qwen/skills"),
];

/// Scan a directory for projects with tool configurations
/// Also syncs discovered skills to the local repository
pub fn scan_directory(root_path: &str, max_depth: usize) -> Vec<ScannedProject> {
    let mut projects = Vec::new();
    let root = Path::new(root_path);

    if !root.exists() || !root.is_dir() {
        return projects;
    }

    scan_directory_recursive(root, 0, max_depth, &mut projects);
    
    // Sync discovered skills to repository
    sync_skills_to_repo(&projects);
    
    projects
}

/// Sync all discovered skills to the local repository
fn sync_skills_to_repo(projects: &[ScannedProject]) {
    for project in projects {
        for skill in &project.skills {
            // Try to add skill to repo, ignore errors (skill may already exist)
            let _ = crate::core::templates::add_skill_to_repo(
                &skill.path,
                &skill.name,
                &skill.tool,
                Some(&project.name),
            );
        }
    }
}

fn scan_directory_recursive(
    dir: &Path,
    current_depth: usize,
    max_depth: usize,
    projects: &mut Vec<ScannedProject>,
) {
    if current_depth > max_depth {
        return;
    }

    // Check if this directory is a project (has tool configs)
    if let Some(project) = check_for_project(dir) {
        projects.push(project);
        // Don't scan subdirectories of a project
        return;
    }

    // Scan subdirectories
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                // Skip hidden directories and common non-project directories
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    if name.starts_with('.') || is_excluded_dir(name) {
                        continue;
                    }
                }
                scan_directory_recursive(&path, current_depth + 1, max_depth, projects);
            }
        }
    }
}

fn is_excluded_dir(name: &str) -> bool {
    matches!(
        name,
        "node_modules"
            | "target"
            | "dist"
            | "build"
            | ".git"
            | "__pycache__"
            | "venv"
            | ".venv"
            | "env"
            | "vendor"
            | "Pods"
            | ".idea"
            | ".vscode"
    )
}

fn check_for_project(dir: &Path) -> Option<ScannedProject> {
    let mut tools: HashMap<String, ToolInfo> = HashMap::new();
    let mut skills: Vec<ProjectSkill> = Vec::new();

    // Check for known tool directories
    for (tool_key, skills_dir) in KNOWN_TOOLS {
        let tool_path = dir.join(skills_dir);
        if tool_path.exists() && tool_path.is_dir() {
            let tool_info = ToolInfo {
                key: tool_key.to_string(),
                skills_dir: skills_dir.to_string(),
            };

            // Collect skills from this tool's directory
            if let Ok(skill_entries) = fs::read_dir(&tool_path) {
                for entry in skill_entries.flatten() {
                    let skill_path = entry.path();
                    if skill_path.is_file() {
                        if let Some(skill) = parse_skill_file(&skill_path, tool_key) {
                            skills.push(skill);
                        }
                    } else if skill_path.is_dir() {
                        // Handle directory-based skills (like .claude/commands/)
                        if let Some(skill) = parse_skill_dir(&skill_path, tool_key) {
                            skills.push(skill);
                        }
                    }
                }
            }

            // Use unique key to avoid duplicates (tool + skills_dir combination)
            let key = format!("{}_{}", tool_key, skills_dir.replace('/', "_"));
            tools.insert(key, tool_info);
        }
    }

    if tools.is_empty() {
        return None;
    }

    let name = dir
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("Unknown")
        .to_string();

    let path = dir.to_string_lossy().to_string();

    Some(ScannedProject {
        path,
        name,
        tools: tools.into_values().collect(),
        skills,
    })
}

fn parse_skill_file(skill_path: &Path, tool: &str) -> Option<ProjectSkill> {
    let name = skill_path
        .file_stem()
        .and_then(|n| n.to_str())?
        .to_string();

    let path = skill_path.to_string_lossy().to_string();

    let last_modified = skill_path
        .metadata()
        .ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0);

    // Try to read description from file (for markdown files)
    let description = if skill_path.extension().map_or(false, |e| e == "md") {
        fs::read_to_string(skill_path)
            .ok()
            .and_then(|content| {
                content
                    .lines()
                    .next()
                    .map(|line| line.trim_start_matches('#').trim().to_string())
            })
    } else {
        None
    };

    Some(ProjectSkill {
        name,
        path,
        tool: tool.to_string(),
        description,
        last_modified,
    })
}

fn parse_skill_dir(skill_path: &Path, tool: &str) -> Option<ProjectSkill> {
    let name = skill_path
        .file_name()
        .and_then(|n| n.to_str())?
        .to_string();

    let path = skill_path.to_string_lossy().to_string();

    let last_modified = skill_path
        .metadata()
        .ok()
        .and_then(|m| m.modified().ok())
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_secs())
        .unwrap_or(0);

    // Try to read description from README.md in the directory
    let description = fs::read_to_string(skill_path.join("README.md"))
        .ok()
        .and_then(|content| {
            content
                .lines()
                .next()
                .map(|line| line.trim_start_matches('#').trim().to_string())
        });

    Some(ProjectSkill {
        name,
        path,
        tool: tool.to_string(),
        description,
        last_modified,
    })
}

/// Get skill content from SKILL.md file
pub fn get_skill_content(skill_path: &str) -> Option<String> {
    let path = Path::new(skill_path);
    
    // If it's a directory, look for SKILL.md inside
    let skill_file = if path.is_dir() {
        path.join("SKILL.md")
    } else if path.is_file() {
        // If it's a file, check if it's a markdown file
        if path.extension().map_or(false, |e| e == "md") {
            path.to_path_buf()
        } else {
            // For non-md files, look for SKILL.md in the same directory
            path.parent()?.join("SKILL.md")
        }
    } else {
        return None;
    };

    if skill_file.exists() && skill_file.is_file() {
        fs::read_to_string(&skill_file).ok()
    } else {
        None
    }
}

/// Get skills for a specific project
pub fn get_project_skills(project_path: &str) -> Vec<ProjectSkill> {
    let mut skills = Vec::new();
    let dir = Path::new(project_path);

    if !dir.exists() || !dir.is_dir() {
        return skills;
    }

    for (tool_key, skills_dir) in KNOWN_TOOLS {
        let tool_path = dir.join(skills_dir);
        if tool_path.exists() && tool_path.is_dir() {
            if let Ok(entries) = fs::read_dir(&tool_path) {
                for entry in entries.flatten() {
                    let skill_path = entry.path();
                    if skill_path.is_file() {
                        if let Some(skill) = parse_skill_file(&skill_path, tool_key) {
                            skills.push(skill);
                        }
                    } else if skill_path.is_dir() {
                        if let Some(skill) = parse_skill_dir(&skill_path, tool_key) {
                            skills.push(skill);
                        }
                    }
                }
            }
        }
    }

    skills
}

/// Delete a skill from a project (only deletes from project, not from repo)
pub fn delete_project_skill(skill_path: &str) -> Result<(), String> {
    let path = Path::new(skill_path);

    if !path.exists() {
        return Err(format!("Skill path does not exist: {}", skill_path));
    }

    if path.is_dir() {
        fs::remove_dir_all(path)
            .map_err(|e| format!("Failed to delete skill directory: {}", e))?;
    } else if path.is_file() {
        fs::remove_file(path)
            .map_err(|e| format!("Failed to delete skill file: {}", e))?;
    }

    Ok(())
}

/// Check if a skill is used in any saved projects
pub fn check_skill_in_projects(skill_name: &str, tool: &str) -> Vec<String> {
    let mut projects_with_skill: Vec<String> = Vec::new();

    // Get the skills directory for this tool
    let skills_subdir = match tool {
        "claude" => ".claude/skills",
        "codebuddy" => ".codebuddy/skills",
        "cursor" => ".cursor/rules",
        "windsurf" => ".windsurf/rules",
        "qwen" => ".qwen/skills",
        _ => return projects_with_skill,
    };

    // Check all known project paths (from storage)
    // We'll scan common project locations
    let home = std::env::var("HOME")
        .or_else(|_| std::env::var("USERPROFILE"))
        .unwrap_or_default();

    let common_paths = vec![
        Path::new(&home).join("projects"),
        Path::new(&home).join("code"),
        Path::new(&home).join("workspace"),
        Path::new(&home).join("work"),
        Path::new(&home).join("dev"),
    ];

    for base_path in common_paths {
        if base_path.exists() {
            check_projects_for_skill(&base_path, skills_subdir, skill_name, &mut projects_with_skill);
        }
    }

    projects_with_skill
}

fn check_projects_for_skill(
    dir: &Path,
    skills_subdir: &str,
    skill_name: &str,
    found_projects: &mut Vec<String>,
) {
    if let Ok(entries) = fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();

            // Check if this is a project with the skill
            let skill_path = path.join(skills_subdir).join(skill_name);
            if skill_path.exists() {
                if let Some(name) = path.file_name().and_then(|n| n.to_str()) {
                    found_projects.push(name.to_string());
                }
            }

            // Recursively check subdirectories (limited depth)
            if path.is_dir() {
                let dir_name = path.file_name()
                    .and_then(|n| n.to_str())
                    .unwrap_or("");

                // Skip hidden and common non-project directories
                if !dir_name.starts_with('.')
                    && !matches!(dir_name, "node_modules" | "target" | "dist" | "build" | ".git")
                {
                    check_projects_for_skill(&path, skills_subdir, skill_name, found_projects);
                }
            }
        }
    }
}