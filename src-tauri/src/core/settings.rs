use serde::{Deserialize, Serialize};
use std::fs;
use std::path::PathBuf;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Settings {
    pub scan_depth: usize,
    pub exclude_dirs: Vec<String>,
    pub skill_repo_path: Option<String>,
}

impl Default for Settings {
    fn default() -> Self {
        Settings {
            scan_depth: 3,
            exclude_dirs: vec![
                "node_modules".to_string(),
                "target".to_string(),
                "dist".to_string(),
                "build".to_string(),
                ".git".to_string(),
                "__pycache__".to_string(),
                "venv".to_string(),
                ".venv".to_string(),
                "env".to_string(),
                "vendor".to_string(),
                "Pods".to_string(),
            ],
            skill_repo_path: None,
        }
    }
}

/// Get the settings file path
fn get_settings_path() -> PathBuf {
    let app_data = std::env::var("APPDATA")
        .or_else(|_| std::env::var("HOME"))
        .unwrap_or_else(|_| ".".to_string());
    
    PathBuf::from(app_data)
        .join("project-skills-manager")
        .join("settings.json")
}

/// Get current settings
pub fn get_settings() -> Settings {
    let settings_path = get_settings_path();

    if !settings_path.exists() {
        return Settings::default();
    }

    match fs::read_to_string(&settings_path) {
        Ok(content) => {
            serde_json::from_str(&content).unwrap_or_else(|_| Settings::default())
        }
        Err(_) => Settings::default(),
    }
}

/// Save settings
pub fn save_settings(settings: &Settings) -> Result<(), String> {
    let settings_path = get_settings_path();
    
    // Create parent directory if it doesn't exist
    if let Some(parent) = settings_path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Failed to create settings directory: {}", e))?;
    }

    let content = serde_json::to_string_pretty(settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;

    fs::write(&settings_path, content)
        .map_err(|e| format!("Failed to write settings file: {}", e))?;

    Ok(())
}