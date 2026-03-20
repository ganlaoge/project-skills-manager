import { useState, useEffect } from "react";
import { Outlet, NavLink, useNavigate, useLocation } from "react-router-dom";
import {
  scanProjects,
  selectDirectory,
  getRepoSkills,
  applySkillToProject,
  ScannedProject,
  SkillTemplate,
} from "../lib/tauri";

const PROJECTS_STORAGE_KEY = "project-skills-manager-projects";

const TOOL_LABELS: Record<string, string> = {
  claude: "Claude Code",
  codebuddy: "Codebuddy",
  cursor: "Cursor",
  windsurf: "Windsurf",
  qwen: "Qwen",
};

export default function Layout() {
  const [projects, setProjects] = useState<ScannedProject[]>([]);
  const [expanded, setExpanded] = useState(true);
  const [showScanModal, setShowScanModal] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  // 从 URL 获取当前选中的项目索引
  const currentProjectIndex = location.pathname.startsWith("/project/")
    ? parseInt(location.pathname.split("/")[2])
    : -1;

  // 从本地存储加载项目
  useEffect(() => {
    const saved = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setProjects(parsed);
      } catch (e) {
        console.error("Failed to load saved projects:", e);
      }
    }
  }, []);

  // 监听 storage 变化（用于同步）
  useEffect(() => {
    const handleStorage = () => {
      const saved = localStorage.getItem(PROJECTS_STORAGE_KEY);
      if (saved) {
        try {
          setProjects(JSON.parse(saved));
        } catch (e) {
          console.error(e);
        }
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  const handleProjectClick = (index: number) => {
    navigate(`/project/${index}`);
  };

  const handleRemoveProject = (e: React.MouseEvent, index: number) => {
    e.stopPropagation();
    const newProjects = projects.filter((_, i) => i !== index);
    setProjects(newProjects);
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(newProjects));

    if (currentProjectIndex === index) {
      navigate("/");
    } else if (currentProjectIndex > index) {
      navigate(`/project/${currentProjectIndex - 1}`);
    }
  };

  const handleScan = (newProjects: ScannedProject[]) => {
    const existingPaths = new Set(projects.map((p) => p.path));
    const merged = [...projects];
    for (const p of newProjects) {
      if (!existingPaths.has(p.path)) {
        merged.push(p);
      }
    }
    setProjects(merged);
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(merged));

    if (newProjects.length > 0) {
      const newIndex = merged.findIndex((p) => p.path === newProjects[0].path);
      if (newIndex !== -1) {
        navigate(`/project/${newIndex}`);
      }
    }
  };

  const handleAddProject = (project: ScannedProject) => {
    const existingPaths = new Set(projects.map((p) => p.path));
    if (!existingPaths.has(project.path)) {
      const newProjects = [...projects, project];
      setProjects(newProjects);
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(newProjects));
      navigate(`/project/${newProjects.length - 1}`);
    } else {
      const index = projects.findIndex((p) => p.path === project.path);
      navigate(`/project/${index}`);
    }
  };

  return (
    <div className="flex h-screen">
      {/* 侧边栏 */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent to-blue-600 flex items-center justify-center shadow-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-primary">技能管理器</h1>
              <p className="text-xs text-muted">AI 编程助手技能管理</p>
            </div>
          </div>
        </div>

        <nav className="sidebar-content">
          {/* 主要导航 */}
          <div className="mb-4">
            <p className="text-xs font-medium text-muted uppercase tracking-wider mb-2 px-3">导航</p>

            {/* 项目 - 可展开 */}
            <div className="mb-1">
              <button
                onClick={() => setExpanded(!expanded)}
                className={`project-item w-full flex items-center justify-between ${
                  location.pathname === "/" || location.pathname.startsWith("/project/")
                    ? "active"
                    : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                  </svg>
                  <span className="font-medium">项目</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted">{projects.length}</span>
                  <svg
                    className={`w-4 h-4 text-muted transition-transform ${expanded ? "rotate-90" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </button>

              {/* 项目列表子目录 */}
              {expanded && (
                <div className="ml-4 mt-1 border-l border-border pl-2">
                  {/* 操作按钮 */}
                  <div className="flex gap-1 mb-1">
                    <button
                      onClick={() => setShowAddModal(true)}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-accent hover:bg-accent-light transition-colors text-xs"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      添加项目
                    </button>
                    <button
                      onClick={() => setShowScanModal(true)}
                      className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg text-secondary hover:bg-surface-hover transition-colors text-xs"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      扫描
                    </button>
                  </div>

                  {/* 项目列表 */}
                  {projects.length === 0 ? (
                    <p className="text-xs text-muted py-2 px-3">暂无项目，点击上方添加</p>
                  ) : (
                    <div className="space-y-0.5">
                      {projects.map((project, index) => (
                        <div
                          key={project.path}
                          onClick={() => handleProjectClick(index)}
                          className={`group flex items-center justify-between py-2 px-3 rounded-lg cursor-pointer transition-colors ${
                            currentProjectIndex === index
                              ? "bg-accent-light text-accent"
                              : "text-secondary hover:bg-surface-hover hover:text-primary"
                          }`}
                        >
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{project.name}</p>
                            <div className="flex items-center gap-1 mt-0.5">
                              {project.tools.slice(0, 2).map((tool) => (
                                <span
                                  key={tool.key}
                                  className={`tool-tag ${tool.key} text-[10px] px-1 py-0`}
                                >
                                  {tool.key}
                                </span>
                              ))}
                              {project.tools.length > 2 && (
                                <span className="text-[10px] text-muted">+{project.tools.length - 2}</span>
                              )}
                            </div>
                          </div>
                          <button
                            onClick={(e) => handleRemoveProject(e, index)}
                            className="opacity-0 group-hover:opacity-100 p-1 text-muted hover:text-danger transition-all"
                            title="移除"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* 本地技能仓库 */}
            <NavLink
              to="/templates"
              className={({ isActive }) =>
                `project-item flex items-center gap-3 ${isActive ? "active" : ""}`
              }
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
              </svg>
              <span className="font-medium">本地技能仓库</span>
            </NavLink>
          </div>

          {/* 设置 */}
          <div className="mt-auto pt-4 border-t border-border">
            <NavLink
              to="/settings"
              className={({ isActive }) =>
                `project-item flex items-center gap-3 py-2 ${isActive ? "active" : ""}`
              }
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <span className="text-sm">设置</span>
            </NavLink>
          </div>
        </nav>

        <div className="sidebar-footer">
          <div className="text-xs text-muted text-center">v0.1.0</div>
        </div>
      </aside>

      {/* 主内容区 */}
      <main className="main-content">
        <Outlet />
      </main>

      {/* 扫描模态框 */}
      {showScanModal && (
        <ScanModal
          onClose={() => setShowScanModal(false)}
          onScan={handleScan}
        />
      )}

      {/* 添加项目模态框 */}
      {showAddModal && (
        <AddProjectModal
          onClose={() => setShowAddModal(false)}
          onAdd={handleAddProject}
        />
      )}
    </div>
  );
}

// 扫描模态框组件
function ScanModal({
  onClose,
  onScan,
}: {
  onClose: () => void;
  onScan: (projects: ScannedProject[]) => void;
}) {
  const [path, setPath] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectDir = async () => {
    const selected = await selectDirectory();
    if (selected) setPath(selected);
  };

  const handleScan = async () => {
    if (!path) return;
    setLoading(true);
    setError(null);
    try {
      const result = await scanProjects(path, 3);
      if (result.length === 0) {
        setError("未找到包含技能的项目");
      } else {
        onScan(result);
        onClose();
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-surface rounded-xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
        <div className="p-6 border-b border-border">
          <h2 className="text-lg font-semibold text-primary">扫描项目</h2>
          <p className="text-sm text-muted mt-1">选择目录扫描包含 AI 工具技能的项目</p>
        </div>

        <div className="p-6">
          <div className="flex gap-2">
            <input
              type="text"
              value={path}
              onChange={(e) => setPath(e.target.value)}
              placeholder="输入或选择要扫描的目录..."
              className="input flex-1"
            />
            <button onClick={handleSelectDir} className="btn btn-secondary">
              浏览
            </button>
          </div>

          {error && <p className="text-sm text-danger mt-3">{error}</p>}
        </div>

        <div className="p-4 bg-surface-hover flex justify-end gap-2">
          <button onClick={onClose} className="btn btn-secondary">
            取消
          </button>
          <button
            onClick={handleScan}
            disabled={loading || !path}
            className="btn btn-primary"
          >
            {loading ? "扫描中..." : "开始扫描"}
          </button>
        </div>
      </div>
    </div>
  );
}

// 添加项目模态框
function AddProjectModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (project: ScannedProject) => void;
}) {
  const [path, setPath] = useState("");
  const [repoSkills, setRepoSkills] = useState<SkillTemplate[]>([]);
  const [selectedSkills, setSelectedSkills] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [step, setStep] = useState<"select" | "install">("select");

  useEffect(() => {
    loadRepoSkills();
  }, []);

  const loadRepoSkills = async () => {
    setLoading(true);
    try {
      const result = await getRepoSkills();
      setRepoSkills(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectDir = async () => {
    const selected = await selectDirectory();
    if (selected) setPath(selected);
  };

  const toggleSkill = (skillKey: string) => {
    const newSelected = new Set(selectedSkills);
    if (newSelected.has(skillKey)) {
      newSelected.delete(skillKey);
    } else {
      newSelected.add(skillKey);
    }
    setSelectedSkills(newSelected);
  };

  const handleNext = () => {
    if (!path) return;
    setStep("install");
  };

  const handleInstall = async () => {
    if (selectedSkills.size === 0) {
      // 没有选择技能，直接添加空项目
      const project: ScannedProject = {
        path,
        name: path.split(/[/\\]/).filter(Boolean).pop() || "未命名项目",
        tools: [],
        skills: [],
      };
      onAdd(project);
      onClose();
      return;
    }

    setInstalling(true);
    try {
      // 安装选中的技能
      for (const skillKey of selectedSkills) {
        const [tool, name] = skillKey.split("::");
        await applySkillToProject(name, tool, path);
      }

      // 扫描项目获取最新状态
      const result = await scanProjects(path, 0);
      if (result.length > 0) {
        onAdd(result[0]);
      } else {
        // 如果扫描失败，创建一个基本项目
        const project: ScannedProject = {
          path,
          name: path.split(/[/\\]/).filter(Boolean).pop() || "未命名项目",
          tools: [],
          skills: [],
        };
        onAdd(project);
      }
      onClose();
    } catch (e) {
      alert("安装失败: " + String(e));
    } finally {
      setInstalling(false);
    }
  };

  // 按工具分组技能
  const groupedSkills = repoSkills.reduce((acc, skill) => {
    if (!acc[skill.tool]) {
      acc[skill.tool] = [];
    }
    acc[skill.tool].push(skill);
    return acc;
  }, {} as Record<string, SkillTemplate[]>);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-surface rounded-xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden max-h-[85vh] flex flex-col">
        <div className="p-6 border-b border-border">
          <h2 className="text-lg font-semibold text-primary">添加项目</h2>
          <p className="text-sm text-muted mt-1">
            {step === "select" ? "选择项目文件夹" : "选择要安装的技能"}
          </p>
        </div>

        {step === "select" ? (
          <>
            <div className="p-6">
              <label className="block text-sm font-medium text-secondary mb-2">项目路径</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={path}
                  onChange={(e) => setPath(e.target.value)}
                  placeholder="选择或输入项目文件夹路径..."
                  className="input flex-1"
                />
                <button onClick={handleSelectDir} className="btn btn-secondary">
                  浏览
                </button>
              </div>
            </div>

            <div className="p-4 bg-surface-hover flex justify-end gap-2 mt-auto">
              <button onClick={onClose} className="btn btn-secondary">
                取消
              </button>
              <button
                onClick={handleNext}
                disabled={!path}
                className="btn btn-primary"
              >
                下一步
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="p-4 border-b border-border bg-surface-hover">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-sm text-muted">项目:</span>
                  <span className="text-sm font-medium text-primary ml-2">
                    {path.split(/[/\\]/).filter(Boolean).pop()}
                  </span>
                </div>
                <button
                  onClick={() => setStep("select")}
                  className="text-sm text-accent hover:underline"
                >
                  修改路径
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6">
              {loading ? (
                <p className="text-muted text-center py-8">加载技能仓库...</p>
              ) : repoSkills.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted mb-2">本地技能仓库为空</p>
                  <p className="text-sm text-muted">请先扫描项目或手动添加技能到仓库</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(groupedSkills).map(([tool, skills]) => (
                    <div key={tool}>
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`tool-tag ${tool} text-xs`}>
                          {TOOL_LABELS[tool] || tool}
                        </span>
                        <span className="text-xs text-muted">{skills.length} 个技能</span>
                      </div>
                      <div className="space-y-1">
                        {skills.map((skill) => {
                          const skillKey = `${skill.tool}::${skill.name}`;
                          const isSelected = selectedSkills.has(skillKey);
                          return (
                            <label
                              key={skill.path}
                              className={`flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-colors ${
                                isSelected
                                  ? "bg-accent-light border border-accent"
                                  : "bg-surface-hover hover:bg-border border border-transparent"
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => toggleSkill(skillKey)}
                                className="w-4 h-4 rounded border-border text-accent focus:ring-accent"
                              />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-primary">{skill.name}</p>
                                {skill.description && (
                                  <p className="text-xs text-muted truncate">{skill.description}</p>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-4 bg-surface-hover flex justify-between items-center">
              <p className="text-sm text-muted">
                已选择 <span className="font-medium text-primary">{selectedSkills.size}</span> 个技能
              </p>
              <div className="flex gap-2">
                <button onClick={onClose} className="btn btn-secondary">
                  取消
                </button>
                <button
                  onClick={handleInstall}
                  disabled={installing}
                  className="btn btn-primary"
                >
                  {installing
                    ? "安装中..."
                    : selectedSkills.size === 0
                    ? "跳过，直接添加"
                    : `安装 ${selectedSkills.size} 个技能`}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}