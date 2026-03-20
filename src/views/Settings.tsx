import { useState, useEffect } from "react";
import {
  getSettings,
  saveSettings,
  selectDirectory,
  Settings as SettingsType,
} from "../lib/tauri";

export default function Settings() {
  const [settings, setSettings] = useState<SettingsType>({
    scanDepth: 3,
    excludeDirs: ["node_modules", ".git", "target", "dist", "build"],
    skillRepoPath: null,
  });
  const [loading, setLoading] = useState(true);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const result = await getSettings();
      setSettings(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      await saveSettings(settings);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (e) {
      alert(String(e));
    }
  };

  const handleSelectRepoPath = async () => {
    const selected = await selectDirectory();
    if (selected) {
      setSettings({ ...settings, skillRepoPath: selected });
    }
  };

  const handleClearRepoPath = () => {
    setSettings({ ...settings, skillRepoPath: null });
  };

  if (loading) {
    return (
      <div className="p-8">
        <p className="text-muted">加载中...</p>
      </div>
    );
  }

  return (
    <div className="p-8">
      <div className="max-w-2xl mx-auto">
        {/* 页面标题 */}
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-primary mb-2">设置</h1>
          <p className="text-secondary">配置应用程序行为</p>
        </div>

        <div className="space-y-8">
          {/* 扫描设置 */}
          <section className="bg-surface rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-primary mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              扫描设置
            </h2>

            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-primary mb-2">
                  扫描深度
                </label>
                <input
                  type="number"
                  value={settings.scanDepth}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      scanDepth: parseInt(e.target.value) || 3,
                    })
                  }
                  min={1}
                  max={10}
                  className="input w-32"
                />
                <p className="text-sm text-muted mt-2">
                  扫描目录时的最大递归深度
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-primary mb-2">
                  排除目录
                </label>
                <input
                  type="text"
                  value={settings.excludeDirs.join(", ")}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      excludeDirs: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="input"
                  placeholder="node_modules, .git, target..."
                />
                <p className="text-sm text-muted mt-2">
                  用逗号分隔要跳过的目录名称
                </p>
              </div>
            </div>
          </section>

          {/* 存储设置 */}
          <section className="bg-surface rounded-xl border border-border p-6">
            <h2 className="text-lg font-semibold text-primary mb-4 flex items-center gap-2">
              <svg className="w-5 h-5 text-accent" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
              </svg>
              存储设置
            </h2>

            <div>
              <label className="block text-sm font-medium text-primary mb-2">
                本地技能仓库路径
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.skillRepoPath || ""}
                  onChange={(e) =>
                    setSettings({ ...settings, skillRepoPath: e.target.value || null })
                  }
                  placeholder="默认: %APPDATA%/project-skills-manager/skill-repo"
                  className="input flex-1"
                />
                <button onClick={handleSelectRepoPath} className="btn btn-secondary">
                  浏览
                </button>
                {settings.skillRepoPath && (
                  <button onClick={handleClearRepoPath} className="btn btn-secondary text-danger">
                    重置
                  </button>
                )}
              </div>
              <p className="text-sm text-muted mt-2">
                设置自定义路径存储本地技能仓库，留空使用默认路径
              </p>
            </div>
          </section>

          {/* 保存按钮 */}
          <div className="flex items-center gap-4">
            <button onClick={handleSave} className="btn btn-primary px-8">
              {saved ? (
                <>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  已保存
                </>
              ) : (
                "保存设置"
              )}
            </button>
            {saved && (
              <span className="text-sm text-success">设置已保存成功</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}