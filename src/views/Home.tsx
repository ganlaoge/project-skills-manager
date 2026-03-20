import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { scanProjects, selectDirectory, ScannedProject } from "../lib/tauri";

const PROJECTS_STORAGE_KEY = "project-skills-manager-projects";

export default function Home() {
  const [showScanModal, setShowScanModal] = useState(false);
  const navigate = useNavigate();

  const handleScan = (newProjects: ScannedProject[]) => {
    // 保存到本地存储
    const saved = localStorage.getItem(PROJECTS_STORAGE_KEY);
    let existing: ScannedProject[] = [];
    try {
      existing = saved ? JSON.parse(saved) : [];
    } catch (e) {
      console.error(e);
    }

    const existingPaths = new Set(existing.map((p) => p.path));
    const merged = [...existing];
    for (const p of newProjects) {
      if (!existingPaths.has(p.path)) {
        merged.push(p);
      }
    }
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(merged));

    // 触发 storage 事件以更新侧边栏
    window.dispatchEvent(new StorageEvent("storage"));

    // 跳转到第一个新项目
    if (newProjects.length > 0) {
      const newIndex = merged.findIndex((p) => p.path === newProjects[0].path);
      if (newIndex !== -1) {
        navigate(`/project/${newIndex}`);
      }
    }
  };

  return (
    <div className="h-full flex items-center justify-center">
      <div className="text-center">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-accent to-blue-600 mx-auto mb-6 flex items-center justify-center shadow-xl">
          <svg className="w-10 h-10 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold text-primary mb-2">欢迎使用技能管理器</h1>
        <p className="text-secondary mb-8 max-w-md">
          扫描项目目录，发现和管理 AI 编程助手的技能文件
        </p>
        <button
          onClick={() => setShowScanModal(true)}
          className="btn btn-primary px-8 py-3 text-base"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          扫描项目
        </button>
        <p className="text-xs text-muted mt-4">
          或从左侧选择已有项目
        </p>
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