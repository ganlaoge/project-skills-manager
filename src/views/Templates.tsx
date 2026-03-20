import { useState, useEffect } from "react";
import {
  getRepoSkills,
  removeSkillFromRepo,
  getSkillContent,
  openFolder,
  scanProjects,
  selectDirectory,
  checkSkillInProjects,
  SkillTemplate,
  ScannedProject,
} from "../lib/tauri";
import MarkdownViewer from "../components/MarkdownViewer";

const TOOLS = [
  { key: "all", label: "全部" },
  { key: "claude", label: "Claude Code" },
  { key: "codebuddy", label: "Codebuddy" },
  { key: "cursor", label: "Cursor" },
  { key: "windsurf", label: "Windsurf" },
  { key: "qwen", label: "Qwen" },
];

const TOOL_LABELS: Record<string, string> = {
  claude: "Claude Code",
  codebuddy: "Codebuddy",
  cursor: "Cursor",
  windsurf: "Windsurf",
  qwen: "Qwen",
};

export default function Templates() {
  const [allSkills, setAllSkills] = useState<SkillTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTool, setActiveTool] = useState("all");
  const [showScanModal, setShowScanModal] = useState(false);

  const loadSkills = async () => {
    setLoading(true);
    try {
      const result = await getRepoSkills();
      setAllSkills(result);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSkills();
  }, []);

  const handleDelete = async (name: string, tool: string) => {
    // 检查是否有项目使用该技能
    try {
      const projects = await checkSkillInProjects(name, tool);

      let confirmMessage = `确定要从仓库中删除技能 "${name}" 吗？`;
      if (projects.length > 0) {
        confirmMessage = `以下项目使用了本技能：\n${projects.map(p => `• ${p}`).join('\n')}\n\n是否确认删除？`;
      }

      if (!confirm(confirmMessage)) return;

      await removeSkillFromRepo(name, tool);
      loadSkills();
    } catch (e) {
      alert(String(e));
    }
  };

  const handleScan = async (_newProjects: ScannedProject[]) => {
    await loadSkills();
    setShowScanModal(false);
  };

  const groupedSkills = allSkills.reduce((acc, skill) => {
    if (!acc[skill.tool]) {
      acc[skill.tool] = [];
    }
    acc[skill.tool].push(skill);
    return acc;
  }, {} as Record<string, SkillTemplate[]>);

  const displaySkills = activeTool === "all"
    ? allSkills
    : allSkills.filter((s) => s.tool === activeTool);

  return (
    <div className="p-8">
      <div className="max-w-4xl mx-auto">
        {/* 页面标题 */}
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-primary mb-2">本地技能仓库</h1>
              <p className="text-secondary">
                扫描项目时发现的技能会自动同步到本地仓库，可快速应用到其他项目。
              </p>
            </div>
            <button
              onClick={() => setShowScanModal(true)}
              className="btn btn-primary"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              扫描项目
            </button>
          </div>
        </div>

        {/* 工具筛选标签 */}
        <div className="filter-tabs mb-6 inline-flex">
          {TOOLS.map((tool) => (
            <button
              key={tool.key}
              onClick={() => setActiveTool(tool.key)}
              className={`filter-tab ${activeTool === tool.key ? "active" : ""}`}
            >
              {tool.label}
              {tool.key !== "all" && (
                <span className="ml-1 opacity-70">
                  ({groupedSkills[tool.key]?.length || 0})
                </span>
              )}
            </button>
          ))}
        </div>

        {/* 技能列表 */}
        {loading ? (
          <div className="text-center py-12">
            <p className="text-muted">加载中...</p>
          </div>
        ) : displaySkills.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">
              <svg className="w-10 h-10 text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
              </svg>
            </div>
            <p className="empty-state-title">暂无技能</p>
            <p className="empty-state-description">
              点击上方"扫描项目"按钮，发现的技能会自动添加到仓库
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {activeTool === "all" ? (
              Object.entries(groupedSkills).map(([tool, toolSkills]) => (
                <div key={tool} className="fade-in">
                  <div className="flex items-center gap-3 mb-4">
                    <span className={`tool-tag ${tool} text-sm px-3 py-1`}>
                      {TOOL_LABELS[tool] || tool}
                    </span>
                    <span className="text-sm text-muted">{toolSkills.length} 个技能</span>
                  </div>
                  <div className="space-y-3">
                    {toolSkills.map((skill) => (
                      <SkillCard
                        key={skill.path}
                        skill={skill}
                        onDelete={handleDelete}
                        showTool={false}
                      />
                    ))}
                  </div>
                </div>
              ))
            ) : (
              <div className="space-y-3 fade-in">
                {displaySkills.map((skill) => (
                  <SkillCard
                    key={skill.path}
                    skill={skill}
                    onDelete={handleDelete}
                    showTool={false}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 扫描模态框 */}
      {showScanModal && (
        <ScanModal
          onClose={() => setShowScanModal(false)}
          onScan={handleScan}
        />
      )}
    </div>
  );
}

interface SkillCardProps {
  skill: SkillTemplate;
  onDelete: (name: string, tool: string) => void;
  showTool?: boolean;
}

function SkillCard({ skill, onDelete, showTool = true }: SkillCardProps) {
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
            {showTool && (
              <span className={`tool-tag ${skill.tool}`}>
                {TOOL_LABELS[skill.tool] || skill.tool}
              </span>
            )}
          </div>
          <div className="skill-actions">
            <button
              onClick={handlePreview}
              disabled={loading}
              className="btn btn-secondary btn-sm"
            >
              {loading ? "加载中..." : "预览"}
            </button>
            <button
              onClick={handleOpenFolder}
              className="btn btn-secondary btn-sm"
              title="打开所在文件夹"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
              </svg>
              打开
            </button>
            <button
              onClick={() => onDelete(skill.name, skill.tool)}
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
        <div className="flex items-center gap-3 mt-2">
          {skill.description && (
            <span className="text-sm text-secondary">{skill.description}</span>
          )}
          {skill.sourceProject && (
            <span className="text-xs text-muted">来源: {skill.sourceProject}</span>
          )}
        </div>
      </div>

      {showViewer && content && (
        <MarkdownViewer
          content={content}
          title={skill.name}
          onClose={() => setShowViewer(false)}
        />
      )}
    </>
  );
}

// 扫描模态框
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
          <p className="text-sm text-muted mt-1">扫描项目会将发现的技能同步到仓库</p>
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