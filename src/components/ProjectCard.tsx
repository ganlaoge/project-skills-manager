import { useState, useEffect } from "react";
import {
  ScannedProject,
  ProjectSkill,
  getSkillContent,
  getRepoSkills,
  applySkillToProject,
  SkillTemplate,
} from "../lib/tauri";
import MarkdownViewer from "./MarkdownViewer";

interface Props {
  project: ScannedProject;
  onRefresh?: () => void;
}

const TOOL_LABELS: Record<string, string> = {
  claude: "Claude Code",
  codebuddy: "Codebuddy",
  cursor: "Cursor",
  windsurf: "Windsurf",
  qwen: "Qwen",
};

export default function ProjectCard({ project, onRefresh }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);

  return (
    <>
      <div className="border border-border rounded bg-surface">
        <div
          className="p-4 cursor-pointer flex items-center justify-between"
          onClick={() => setExpanded(!expanded)}
        >
          <div>
            <h3 className="font-medium text-primary">{project.name}</h3>
            <p className="text-sm text-muted truncate">{project.path}</p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex gap-1">
              {project.tools.map((tool) => (
                <span
                  key={tool.key}
                  className="px-2 py-0.5 text-xs rounded bg-accent-light text-accent"
                >
                  {TOOL_LABELS[tool.key] || tool.key}
                </span>
              ))}
            </div>
            <span className="text-sm text-secondary">
              {project.skills.length} 个技能
            </span>
            <span className="text-muted">{expanded ? "−" : "+"}</span>
          </div>
        </div>

        {expanded && (
          <div className="border-t border-border p-4">
            {/* Add skill button */}
            <div className="mb-4">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowAddModal(true);
                }}
                className="px-3 py-1.5 text-sm bg-accent text-white rounded hover:opacity-90 transition-opacity"
              >
                + 从仓库添加技能
              </button>
            </div>

            {/* Skills list */}
            {project.skills.length > 0 ? (
              <div className="space-y-2">
                {project.skills.map((skill) => (
                  <SkillItem key={skill.path} skill={skill} />
                ))}
              </div>
            ) : (
              <p className="text-muted text-sm">暂无技能，点击上方按钮从仓库添加</p>
            )}
          </div>
        )}
      </div>

      {/* Add Skill Modal */}
      {showAddModal && (
        <AddSkillModal
          project={project}
          onClose={() => setShowAddModal(false)}
          onAdded={() => {
            setShowAddModal(false);
            onRefresh?.();
          }}
        />
      )}
    </>
  );
}

function SkillItem({ skill }: { skill: ProjectSkill }) {
  const [showViewer, setShowViewer] = useState(false);
  const [content, setContent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handlePreview = async (e: React.MouseEvent) => {
    e.stopPropagation();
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

  return (
    <>
      <div className="flex items-center justify-between py-1.5 px-2 rounded hover:bg-accent-light/30 group">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-primary truncate">{skill.name}</span>
          {skill.description && (
            <span className="text-sm text-muted truncate">- {skill.description}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">{TOOL_LABELS[skill.tool] || skill.tool}</span>
          <button
            onClick={handlePreview}
            disabled={loading}
            className="opacity-0 group-hover:opacity-100 px-2 py-0.5 text-xs text-accent hover:bg-accent-light rounded transition-all disabled:opacity-50"
            title="预览文档"
          >
            {loading ? "加载中..." : "预览"}
          </button>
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

interface AddSkillModalProps {
  project: ScannedProject;
  onClose: () => void;
  onAdded: () => void;
}

function AddSkillModal({ project, onClose, onAdded }: AddSkillModalProps) {
  const [repoSkills, setRepoSkills] = useState<SkillTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState<string | null>(null);
  const [selectedTool, setSelectedTool] = useState<string | null>(null);

  // Get tools available in this project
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
      alert(`技能 "${skill.name}" 已成功添加到项目`);
      onAdded();
    } catch (e) {
      alert("添加失败: " + String(e));
    } finally {
      setApplying(null);
    }
  };

  // Filter skills by selected tool
  const filteredSkills = repoSkills.filter(
    (s) => s.tool === activeTool
  );

  // Get unique tools from repo
  const repoTools = [...new Set(repoSkills.map((s) => s.tool))];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="relative w-full max-w-2xl max-h-[80vh] mx-4 bg-surface rounded-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h2 className="text-lg font-semibold text-primary">从仓库添加技能</h2>
            <p className="text-sm text-muted">项目: {project.name}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-muted hover:text-primary hover:bg-accent-light rounded transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tool Tabs */}
        <div className="flex gap-2 px-6 py-3 border-b border-border bg-surface/50">
          <span className="text-sm text-secondary mr-2">选择工具:</span>
          {repoTools.map((tool) => (
            <button
              key={tool}
              onClick={() => setSelectedTool(tool)}
              className={`px-3 py-1 text-sm rounded transition-colors ${
                activeTool === tool
                  ? "bg-accent text-white"
                  : "text-secondary hover:text-primary hover:bg-accent-light"
              }`}
            >
              {TOOL_LABELS[tool] || tool}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 overflow-auto p-6">
          {loading ? (
            <p className="text-muted text-center py-8">加载中...</p>
          ) : filteredSkills.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-muted mb-2">仓库中没有 {TOOL_LABELS[activeTool] || activeTool} 的技能</p>
              <p className="text-sm text-muted">扫描项目后，发现的技能会自动添加到仓库</p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredSkills.map((skill) => (
                <div
                  key={skill.path}
                  className="border border-border rounded p-3 flex items-center justify-between hover:border-accent/50 transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <h4 className="font-medium text-primary">{skill.name}</h4>
                    {skill.description && (
                      <p className="text-sm text-muted truncate">{skill.description}</p>
                    )}
                  </div>
                  <button
                    onClick={() => handleApply(skill)}
                    disabled={applying !== null}
                    className="px-3 py-1.5 text-sm bg-accent text-white rounded hover:opacity-90 disabled:opacity-50 transition-opacity"
                  >
                    {applying === skill.name ? "添加中..." : "添加"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-border bg-surface/50 text-center">
          <span className="text-xs text-muted">
            共 {filteredSkills.length} 个可用技能
          </span>
        </div>
      </div>
    </div>
  );
}