import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  scanProjects,
  getSkillContent,
  getRepoSkills,
  applySkillToProject,
  openFolder,
  deleteProjectSkill,
  ScannedProject,
  ProjectSkill,
  SkillTemplate,
} from "../lib/tauri";
import MarkdownViewer from "../components/MarkdownViewer";

const TOOL_LABELS: Record<string, string> = {
  claude: "Claude Code",
  codebuddy: "Codebuddy",
  cursor: "Cursor",
  windsurf: "Windsurf",
  qwen: "Qwen",
};

const PROJECTS_STORAGE_KEY = "project-skills-manager-projects";

export default function ProjectDetail() {
  const { index } = useParams<{ index: string }>();
  const navigate = useNavigate();

  const [projects, setProjects] = useState<ScannedProject[]>([]);
  const [selectedTool, setSelectedTool] = useState<string>("all");
  const [showAddModal, setShowAddModal] = useState(false);

  const projectIndex = parseInt(index || "-1");
  const project = projects[projectIndex];

  // 从本地存储加载项目
  useEffect(() => {
    const saved = localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (saved) {
      try {
        setProjects(JSON.parse(saved));
      } catch (e) {
        console.error("Failed to load projects:", e);
      }
    }
  }, [index]);

  // 如果项目不存在，跳转到首页
  useEffect(() => {
    if (projects.length > 0 && !project && projectIndex >= 0) {
      navigate("/");
    }
  }, [project, projectIndex, navigate, projects.length]);

  const refreshProject = async () => {
    if (!project) return;
    const result = await scanProjects(project.path, 0);
    if (result.length > 0) {
      const newProjects = [...projects];
      newProjects[projectIndex] = result[0];
      setProjects(newProjects);
      localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(newProjects));
    }
  };

  const handleDeleteSkill = async (skill: ProjectSkill) => {
    if (!confirm(`确定要从项目中删除技能 "${skill.name}" 吗？\n\n注意：这只会删除项目中的技能，不会影响本地技能仓库。`)) {
      return;
    }

    try {
      await deleteProjectSkill(skill.path);
      await refreshProject();
    } catch (e) {
      alert("删除失败: " + String(e));
    }
  };

  if (!project) {
    return (
      <div className="h-full flex items-center justify-center">
        <p className="text-muted">加载中...</p>
      </div>
    );
  }

  const projectTools = project.tools.map((t) => t.key);
  const uniqueTools = [...new Set(projectTools)];

  const filteredSkills = project.skills.filter(
    (s) => selectedTool === "all" || s.tool === selectedTool
  );

  return (
    <div className="h-full overflow-auto">
      {/* 详情头部 */}
      <div className="detail-header">
        <div className="flex items-start justify-between">
          <div>
            <h1>{project.name}</h1>
            <div className="flex items-center gap-2 mt-1">
              <span className="breadcrumb">{project.path}</span>
              <button
                onClick={() => openFolder(project.path)}
                className="btn btn-ghost btn-sm"
                title="打开项目文件夹"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
                </svg>
                打开文件夹
              </button>
            </div>
          </div>
          <button onClick={() => setShowAddModal(true)} className="btn btn-primary">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            从仓库添加技能
          </button>
        </div>
      </div>

      {/* 工具筛选 + 技能列表 */}
      <div className="p-8">
        {uniqueTools.length > 1 && (
          <div className="filter-tabs mb-6 inline-flex">
            <button
              onClick={() => setSelectedTool("all")}
              className={`filter-tab ${selectedTool === "all" ? "active" : ""}`}
            >
              全部 ({project.skills.length})
            </button>
            {uniqueTools.map((tool) => {
              const count = project.skills.filter((s) => s.tool === tool).length;
              return (
                <button
                  key={tool}
                  onClick={() => setSelectedTool(tool)}
                  className={`filter-tab ${selectedTool === tool ? "active" : ""}`}
                >
                  {TOOL_LABELS[tool] || tool} ({count})
                </button>
              );
            })}
          </div>
        )}

        {filteredSkills.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg className="w-10 h-10 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="empty-state-title">暂无技能</p>
            <p className="empty-state-description">点击上方按钮从仓库添加技能</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredSkills.map((skill) => (
              <SkillCard
                key={skill.path}
                skill={skill}
                onDelete={handleDeleteSkill}
              />
            ))}
          </div>
        )}
      </div>

      {/* 添加技能模态框 */}
      {showAddModal && (
        <AddSkillModal
          project={project}
          onClose={() => setShowAddModal(false)}
          onAdded={async () => {
            await refreshProject();
            setShowAddModal(false);
          }}
        />
      )}
    </div>
  );
}

interface SkillCardProps {
  skill: ProjectSkill;
  onDelete: (skill: ProjectSkill) => void;
}

function SkillCard({ skill, onDelete }: SkillCardProps) {
  const [showViewer, setShowViewer] = useState(false);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePreview = async () => {
    if (content) {
      setShowViewer(true);
      return;
    }
    setLoading(true);
    try {
      const result = await getSkillContent(skill.path);
      if (result) {
        setContent(result);
        setShowViewer(true);
      } else {
        alert("未找到技能文档 (SKILL.md)");
      }
    } catch (err) {
      alert("读取技能文档失败: " + err);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenFolder = async () => {
    await openFolder(skill.path);
  };

  return (
    <>
      <div className="skill-card group">
        <div className="skill-header">
          <div className="flex items-center gap-3">
            <span className="skill-name">{skill.name}</span>
            <span className={`tool-tag ${skill.tool}`}>
              {TOOL_LABELS[skill.tool] || skill.tool}
            </span>
          </div>
          <div className="skill-actions">
            <button onClick={handlePreview} disabled={loading} className="btn btn-secondary btn-sm">
              {loading ? "加载中..." : "预览"}
            </button>
            <button onClick={handleOpenFolder} className="btn btn-secondary btn-sm" title="打开所在文件夹">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              打开
            </button>
            <button
              onClick={() => onDelete(skill)}
              className="btn btn-ghost btn-sm text-danger hover:text-danger"
              title="删除技能"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              删除
            </button>
          </div>
        </div>
        {skill.description && <p className="skill-description">{skill.description}</p>}
        <p className="text-xs text-muted mt-2">{skill.path}</p>
      </div>

      {showViewer && content && (
        <MarkdownViewer content={content} title={skill.name} onClose={() => setShowViewer(false)} />
      )}
    </>
  );
}

function AddSkillModal({
  project,
  onClose,
  onAdded,
}: {
  project: ScannedProject;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [repoSkills, setRepoSkills] = useState<SkillTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState<string | null>(null);
  const [selectedTool, setSelectedTool] = useState<string | null>(null);

  const projectTools = project.tools.map((t) => t.key);
  const activeTool = selectedTool || projectTools[0] || "claude";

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

  const handleApply = async (skill: SkillTemplate) => {
    setApplying(skill.name);
    try {
      await applySkillToProject(skill.name, skill.tool, project.path);
      onAdded();
    } catch (e) {
      alert("添加失败: " + String(e));
      setApplying(null);
    }
  };

  const filteredSkills = repoSkills.filter((s) => s.tool === activeTool);
  const repoTools = [...new Set(repoSkills.map((s) => s.tool))];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-surface rounded-xl shadow-2xl w-full max-w-2xl mx-4 overflow-hidden max-h-[80vh] flex flex-col">
        <div className="p-6 border-b border-border">
          <h2 className="text-lg font-semibold text-primary">从仓库添加技能</h2>
          <p className="text-sm text-muted mt-1">项目: {project.name}</p>
        </div>

        <div className="p-4 border-b border-border flex gap-2">
          {repoTools.map((tool) => (
            <button
              key={tool}
              onClick={() => setSelectedTool(tool)}
              className={`btn btn-sm ${activeTool === tool ? "btn-primary" : "btn-secondary"}`}
            >
              {TOOL_LABELS[tool] || tool}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-auto p-6">
          {loading ? (
            <p className="text-muted text-center py-8">加载中...</p>
          ) : filteredSkills.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted mb-2">仓库中没有 {TOOL_LABELS[activeTool]} 的技能</p>
              <p className="text-sm text-muted">扫描项目后，发现的技能会自动添加到仓库</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSkills.map((skill) => (
                <div
                  key={skill.path}
                  className="border border-border rounded-lg p-4 flex items-center justify-between hover:border-accent transition-colors"
                >
                  <div>
                    <h4 className="font-medium text-primary">{skill.name}</h4>
                    {skill.description && <p className="text-sm text-muted mt-1">{skill.description}</p>}
                  </div>
                  <button
                    onClick={() => handleApply(skill)}
                    disabled={applying !== null}
                    className="btn btn-primary btn-sm"
                  >
                    {applying === skill.name ? "添加中..." : "添加"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 bg-surface-hover flex justify-end">
          <button onClick={onClose} className="btn btn-secondary">
            关闭
          </button>
        </div>
      </div>
    </div>
  );
}