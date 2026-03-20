mod core;

use core::{ProjectSkill, ScannedProject, Settings, SkillTemplate, Template};

// Tauri Commands

#[tauri::command]
fn scan_projects(root_path: String, max_depth: usize) -> Vec<ScannedProject> {
    core::scan_directory(&root_path, max_depth)
}

#[tauri::command]
fn get_project_skills(project_path: String) -> Vec<ProjectSkill> {
    core::get_project_skills(&project_path)
}

#[tauri::command]
fn get_skill_content(skill_path: String) -> Option<String> {
    core::get_skill_content(&skill_path)
}

#[tauri::command]
fn get_repo_skills(tool: Option<String>) -> Vec<SkillTemplate> {
    core::get_repo_skills(tool.as_deref())
}

#[tauri::command]
fn add_skill_to_repo(
    skill_path: String,
    skill_name: String,
    tool: String,
    source_project: Option<String>,
) -> Result<(), String> {
    core::add_skill_to_repo(&skill_path, &skill_name, &tool, source_project.as_deref())
}

#[tauri::command]
fn remove_skill_from_repo(skill_name: String, tool: String) -> Result<(), String> {
    core::remove_skill_from_repo(&skill_name, &tool)
}

#[tauri::command]
fn delete_project_skill(skill_path: String) -> Result<(), String> {
    core::delete_project_skill(&skill_path)
}

#[tauri::command]
fn check_skill_in_projects(skill_name: String, tool: String) -> Vec<String> {
    core::check_skill_in_projects(&skill_name, &tool)
}

#[tauri::command]
fn apply_skill_to_project(
    skill_name: String,
    tool: String,
    project_path: String,
) -> Result<(), String> {
    core::apply_skill_to_project(&skill_name, &tool, &project_path)
}

#[tauri::command]
fn get_templates() -> Vec<Template> {
    core::get_templates()
}

#[tauri::command]
fn delete_template(template_name: String) -> Result<(), String> {
    core::delete_template(&template_name)
}

#[tauri::command]
fn get_settings() -> Settings {
    core::get_settings()
}

#[tauri::command]
fn save_settings(settings: Settings) -> Result<(), String> {
    core::save_settings(&settings)
}

#[tauri::command]
async fn select_directory(app: tauri::AppHandle) -> Option<String> {
    use tauri_plugin_dialog::DialogExt;

    let dir = app.dialog().file().blocking_pick_folder();
    dir.map(|p| p.to_string())
}

#[tauri::command]
async fn open_folder(path: String) -> Result<(), String> {
    use std::path::PathBuf;
    use std::process::Command;

    // 将路径中的正斜杠替换为 Windows 反斜杠
    let normalized_path = if cfg!(target_os = "windows") {
        path.replace('/', "\\")
    } else {
        path
    };

    let path_obj = PathBuf::from(&normalized_path);

    // 确定要打开的文件夹路径
    let folder_path = if path_obj.exists() {
        if path_obj.is_file() {
            // 如果是文件，打开父目录
            path_obj.parent().map(|p| p.to_path_buf()).unwrap_or(path_obj)
        } else {
            // 如果是目录，直接打开
            path_obj
        }
    } else {
        // 路径不存在，尝试打开父目录
        path_obj.parent().map(|p| p.to_path_buf()).unwrap_or(path_obj)
    };

    #[cfg(target_os = "windows")]
    {
        let folder_str = folder_path.to_string_lossy().to_string();
        
        Command::new("explorer")
            .arg(&folder_str)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&folder_path)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(&folder_path)
            .spawn()
            .map_err(|e| format!("Failed to open folder: {}", e))?;
    }

    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![
            scan_projects,
            get_project_skills,
            get_skill_content,
            get_repo_skills,
            add_skill_to_repo,
            remove_skill_from_repo,
            delete_project_skill,
            check_skill_in_projects,
            apply_skill_to_project,
            get_templates,
            delete_template,
            get_settings,
            save_settings,
            select_directory,
            open_folder,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}