import React, { useRef, useState } from 'react';
import { Plus, RotateCcw, Trash2 } from 'lucide-react';
import { MindNode, PALETTE } from '../types';
import { uid } from '../lib/db';
import { Translations } from '../i18n';

interface MindMapEditorProps {
  nodes: MindNode[];
  onChange: (nodes: MindNode[]) => void;
  t: Translations;
}

export const MindMapEditor: React.FC<MindMapEditorProps> = ({
  nodes,
  onChange,
  t,
}) => {
  const [selectedId, setSelectedId] = useState<string | null>(nodes[0]?.id ?? null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const selected = nodes.find((n) => n.id === selectedId) || null;
  const byId = new Map(nodes.map((n) => [n.id, n]));

  const addChild = (parentId: string) => {
    const parent = byId.get(parentId);
    if (!parent) return;
    const siblingCount = nodes.filter((n) => n.parentId === parentId).length;
    const angle = (siblingCount * 0.9 - 1.1) * Math.PI * 0.45;
    const x = Math.max(24, Math.min(800, Math.round(parent.x + Math.cos(angle) * 210)));
    const y = Math.max(24, Math.min(540, Math.round(parent.y + Math.sin(angle) * 140)));
    const color = PALETTE[(nodes.length + 1) % PALETTE.length];
    const next: MindNode = {
      id: uid(),
      parentId,
      text: 'New Concept',
      x,
      y,
      color,
    };
    onChange([...nodes, next]);
    setSelectedId(next.id);
    setEditingId(next.id);
  };

  const removeNode = (id: string) => {
    const target = byId.get(id);
    if (!target || target.parentId === null) return;
    const toDrop = new Set<string>([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const n of nodes) {
        if (n.parentId && toDrop.has(n.parentId) && !toDrop.has(n.id)) {
          toDrop.add(n.id);
          changed = true;
        }
      }
    }
    onChange(nodes.filter((n) => !toDrop.has(n.id)));
    setSelectedId(target.parentId);
  };

  const autoLayout = () => {
    const root = nodes.find((n) => n.parentId === null);
    if (!root) return;
    const children = nodes.filter((n) => n.parentId === root.id);
    const placed = new Map<string, { x: number; y: number }>();
    placed.set(root.id, { x: 415, y: 270 });
    children.forEach((child, idx) => {
      const ang = (idx / Math.max(1, children.length)) * Math.PI * 2 - Math.PI / 2;
      placed.set(child.id, {
        x: Math.round(415 + Math.cos(ang) * 255),
        y: Math.round(270 + Math.sin(ang) * 185),
      });
    });
    onChange(
      nodes.map((n) => {
        const pos = placed.get(n.id);
        return pos ? { ...n, x: pos.x, y: pos.y } : n;
      })
    );
  };

  const onNodePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    node: MindNode
  ) => {
    if (editingId === node.id) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(node.id);
    dragRef.current = {
      id: node.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: node.x,
      origY: node.y,
    };
  };

  const onStageMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    const rect = stageRef.current?.getBoundingClientRect();
    const scaleX = rect ? 1000 / rect.width : 1;
    const scaleY = rect ? 640 / rect.height : 1;
    const nx = Math.max(12, Math.min(820, Math.round(d.origX + (e.clientX - d.startX) * scaleX)));
    const ny = Math.max(12, Math.min(580, Math.round(d.origY + (e.clientY - d.startY) * scaleY)));
    onChange(nodes.map((n) => (n.id === d.id ? { ...n, x: nx, y: ny } : n)));
  };

  const onStageUp = () => {
    dragRef.current = null;
  };

  return (
    <div className="flex h-full flex-col">
      {/* Node Controls */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-slate-900">
        <button
          type="button"
          disabled={!selected}
          onClick={() => selected && addChild(selected.id)}
          className="flex items-center gap-1.5 rounded-md bg-[#7c1627] px-3 py-1.5 font-medium text-white hover:bg-[#61111e] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          <span className="whitespace-nowrap">{t.addChild}</span>
        </button>

        {selected && (
          <div className="flex items-center gap-1">
            {PALETTE.slice(0, 6).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() =>
                  onChange(nodes.map((n) => (n.id === selected.id ? { ...n, color: c } : n)))
                }
                className={`h-5 w-5 rounded-full border-2 ${
                  selected.color === c ? 'border-slate-900 dark:border-white' : 'border-transparent'
                }`}
                style={{ backgroundColor: c }}
                title="Node color"
              />
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={autoLayout}
          className="flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Auto Arrange</span>
        </button>

        {selected && selected.parentId !== null && (
          <button
            type="button"
            onClick={() => removeNode(selected.id)}
            className="ml-auto flex items-center gap-1 rounded-md border border-red-200 px-2.5 py-1.5 text-red-700 hover:bg-red-50 dark:border-red-900 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>
        )}
      </div>

      {/* Stage */}
      <div className="thin-scroll flex flex-1 items-center justify-center overflow-auto bg-slate-100 p-4 dark:bg-slate-950">
        <div
          ref={stageRef}
          onPointerMove={onStageMove}
          onPointerUp={onStageUp}
          onPointerCancel={onStageUp}
          onClick={() => {
            setEditingId(null);
          }}
          className="paper-dots relative w-full max-w-[1000px] overflow-hidden rounded-lg border border-slate-300 bg-white shadow-sm dark:border-slate-700"
          style={{ aspectRatio: '1000 / 640' }}
        >
          {/* SVG Connectors */}
          <svg
            viewBox="0 0 1000 640"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            {nodes.map((node) => {
              if (!node.parentId) return null;
              const parent = byId.get(node.parentId);
              if (!parent) return null;
              const px = parent.x + 85;
              const py = parent.y + 24;
              const cx = node.x + 85;
              const cy = node.y + 24;
              const mid = (px + cx) / 2;
              return (
                <path
                  key={`e-${node.id}`}
                  d={`M ${px} ${py} C ${mid} ${py}, ${mid} ${cy}, ${cx} ${cy}`}
                  fill="none"
                  stroke={node.color}
                  strokeWidth={2.5}
                />
              );
            })}
          </svg>

          {/* Draggable Nodes */}
          {nodes.map((node) => {
            const isRoot = node.parentId === null;
            const isSel = selectedId === node.id;
            return (
              <div
                key={node.id}
                onPointerDown={(e) => onNodePointerDown(e, node)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditingId(node.id);
                }}
                style={{
                  left: `${(node.x / 1000) * 100}%`,
                  top: `${(node.y / 640) * 100}%`,
                  width: '17%',
                  minWidth: '120px',
                  height: '48px',
                  backgroundColor: isRoot ? node.color : '#ffffff',
                  borderColor: node.color,
                  color: isRoot ? '#ffffff' : '#14213d',
                }}
                className={`absolute flex cursor-move select-none items-center justify-center rounded-lg border-2 px-2 text-center text-xs font-semibold shadow-sm transition-shadow ${
                  isSel ? 'ring-2 ring-[#7c1627]/40 ring-offset-1' : ''
                }`}
              >
                {editingId === node.id ? (
                  <input
                    autoFocus
                    value={node.text}
                    onChange={(e) =>
                      onChange(
                        nodes.map((n) =>
                          n.id === node.id ? { ...n, text: e.target.value } : n
                        )
                      )
                    }
                    onBlur={() => setEditingId(null)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === 'Escape') setEditingId(null);
                    }}
                    className="w-full bg-transparent text-center outline-none"
                    style={{ color: isRoot ? '#ffffff' : '#14213d' }}
                  />
                ) : (
                  <span className="truncate">{node.text}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
