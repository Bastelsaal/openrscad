// The right dock: one scrollable column of collapsible sections (Parameters,
// then Model) — not exclusive tabs, because you read the Model numbers *while*
// dragging a Parameter. When a script has no params the whole dock collapses to
// a ~28px labelled spine so it stays discoverable without costing 288px.
//
// A filter field pinned to the top narrows Parameters and Objects together:
// long customizer schemas and part lists don't fit the column.
import { useRef, useState, type ReactNode } from "react";
import { CustomizerPanel } from "./CustomizerPanel";
import { filterObjects, filterParams } from "./dockFilter";
import type { Param, ParamValue } from "./customizer";
import type { PreviewGroup, MeshInfo, Span } from "./viewer";
import type { ObjectRow } from "./objectTree";

/** The Model-section data (a subset of the render status). */
export interface ModelInfo {
  ok: boolean;
  triangleCount: number;
  vertexCount: number;
  area: number;
  volume: number;
  preview: boolean;
  geomErrors: string;
  dims: MeshInfo | null;
  /** Colored preview groups (empty for single-color models). */
  groups: PreviewGroup[];
  /** Names of the resolved in-project library files (tabs beyond main). */
  libraries: string[];
}

interface DockProps {
  // Customizer
  params: Param[];
  overrides: Record<string, ParamValue>;
  onChange: (name: string, value: ParamValue) => void;
  onReset: () => void;
  presets: string[];
  onApplyPreset: (name: string) => void;
  onSavePreset: () => void;
  onDeletePreset: (name: string) => void;
  onImportPresets: (file: File) => void;
  onExportPresets: () => void;
  // Objects (isolate)
  objects: {
    rows: ObjectRow[];
    selected: Span | null;
    isolated: { triangles: number; size: MeshInfo } | null;
    onIsolate: (span: Span | null) => void;
    /** True when the engine provides no provenance (e.g. the OpenSCAD engine). */
    unsupported: boolean;
  };
  // Model
  model: ModelInfo;
  // Layout
  collapsed: boolean;
  onToggleCollapsed: () => void;
  paramsOpen: boolean;
  onToggleParams: () => void;
  objectsOpen: boolean;
  onToggleObjects: () => void;
  modelOpen: boolean;
  onToggleModel: () => void;
}

/** The filter field. Escape clears the text first and only then reaches the
 *  app-level handler (which un-isolates), so one press never does both. */
function DockFilter({
  query,
  onChange,
}: {
  query: string;
  onChange: (query: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="dock-filter" role="search">
      <input
        ref={input}
        type="search"
        aria-label="Filter parameters and objects"
        placeholder="Filter parameters, objects…"
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape" && query) {
            e.preventDefault();
            e.stopPropagation();
            onChange("");
          }
        }}
      />
      {query && (
        <button
          type="button"
          className="dock-filter-clear"
          aria-label="Clear filter"
          title="Clear filter (Esc)"
          onClick={() => {
            onChange("");
            input.current?.focus();
          }}
        >
          ×
        </button>
      )}
    </div>
  );
}

function Section({
  title,
  count,
  open,
  onToggle,
  children,
}: {
  title: string;
  /** Shown beside the title while filtering, e.g. "3 / 12", so a collapsed
   *  section still tells that it has matches. */
  count?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <section className={`dock-section ${open ? "" : "collapsed"}`}>
      <button
        className="dock-section-head"
        onClick={onToggle}
        aria-expanded={open}
      >
        <span className="dock-caret">{open ? "▾" : "▸"}</span>
        <span className="dock-section-title">{title}</span>
        {count && <span className="dock-section-count">{count}</span>}
      </button>
      {open && <div className="dock-section-body">{children}</div>}
    </section>
  );
}

const int = (n: number) => n.toLocaleString();
const f2 = (n: number) =>
  n.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
const cssColor = (c: [number, number, number, number]) =>
  `rgba(${Math.round(c[0] * 255)}, ${Math.round(c[1] * 255)}, ${Math.round(
    c[2] * 255,
  )}, ${c[3]})`;

function ObjectsPanel({
  objects,
  rows,
  query,
}: {
  objects: DockProps["objects"];
  /** The rows left after filtering by `query`. */
  rows: ObjectRow[];
  query: string;
}) {
  if (objects.unsupported) {
    return (
      <div className="dock-empty">
        The OpenSCAD engine provides no provenance, so parts can’t be isolated.
        Switch to the OpenRSCAD engine to inspect and isolate objects.
      </div>
    );
  }
  if (objects.rows.length === 0) {
    return <div className="dock-empty">No geometry to inspect yet.</div>;
  }
  const key = (s: Span | null) => (s ? `${s[0]}:${s[1]}` : "");
  const selKey = key(objects.selected);
  return (
    <div className="objects">
      {objects.isolated && (
        <div className="objects-isolated">
          Isolated: {int(objects.isolated.triangles)} tris ·{" "}
          {f2(objects.isolated.size.x)} × {f2(objects.isolated.size.y)} ×{" "}
          {f2(objects.isolated.size.z)} mm
          <button
            className="objects-clear"
            onClick={() => objects.onIsolate(null)}
          >
            Show all (Esc)
          </button>
        </div>
      )}
      {rows.length === 0 && (
        <div className="objects-empty">No objects match “{query}”.</div>
      )}
      <ul className="objects-list">
        {rows.map((r) => {
          const active = key(r.span) === selKey;
          const isLib = r.span[0] < 0;
          return (
            <li key={`${r.start}:${r.label}`}>
              <button
                className={`objects-row ${active ? "active" : ""}`}
                disabled={isLib}
                title={isLib ? "Unattributable geometry" : "Isolate this part"}
                onClick={() => objects.onIsolate(active ? null : r.span)}
              >
                <span className="objects-label">{r.label}</span>
                <span className="objects-count">{int(r.triangles)}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ModelPanel({ model }: { model: ModelInfo }) {
  if (!model.ok) return <div className="dock-empty">No model yet.</div>;
  const { dims, groups } = model;
  const parts = groups.filter((g) => g.mode !== "background");
  return (
    <div className="model-panel">
      <dl className="model-stats">
        <dt>Triangles</dt>
        <dd>{int(model.triangleCount)}</dd>
        <dt>Vertices</dt>
        <dd>{int(model.vertexCount)}</dd>
        <dt>Area</dt>
        <dd>{f2(model.area)}</dd>
        <dt>Volume</dt>
        <dd>{model.preview ? `≈ ${f2(model.volume)}` : f2(model.volume)}</dd>
        {dims && (
          <>
            <dt>Size</dt>
            <dd>
              {fmt(dims.x)} × {fmt(dims.y)} × {fmt(dims.z)} mm
            </dd>
          </>
        )}
        <dt>Integrity</dt>
        <dd
          className={
            model.geomErrors
              ? "integrity-degraded"
              : model.preview
                ? "integrity-preview"
                : "integrity-exact"
          }
        >
          {model.geomErrors
            ? "Degraded — a CSG op failed"
            : model.preview
              ? "Fast preview — not watertight"
              : "Exact — watertight"}
        </dd>
      </dl>

      {parts.length > 1 && (
        <div className="model-parts">
          <div className="model-subhead">{parts.length} colored parts</div>
          <ul>
            {parts.map((g, i) => (
              <li key={i}>
                <span
                  className="part-swatch"
                  style={{ background: cssColor(g.color) }}
                />
                <span className="part-count">{int(g.count / 3)} tris</span>
                {g.mode === "highlight" && (
                  <span className="part-mode"># highlight</span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {model.libraries.length > 0 && (
        <div className="model-libs">
          <div className="model-subhead">Libraries</div>
          <ul>
            {model.libraries.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Format a bounding-box dimension: whole numbers plain, else up to 2 decimals. */
function fmt(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/\.?0+$/, "");
}

export function Dock(props: DockProps) {
  // Kept here, above the collapsed branch, so it survives a trip to the spine.
  const [filter, setFilter] = useState("");
  if (props.collapsed) {
    return (
      <aside className="dock collapsed">
        <button
          className="dock-spine"
          onClick={props.onToggleCollapsed}
          title="Show the Parameters and Model panels"
          aria-label="Expand dock"
        >
          <span className="dock-spine-label">Parameters · Model</span>
        </button>
      </aside>
    );
  }
  const hasParams = props.params.length > 0;
  const query = filter.trim();
  const params = filterParams(props.params, query);
  const rows = filterObjects(props.objects.rows, query);
  const count = (shown: number, total: number) =>
    query && total > 0 ? `${shown} / ${total}` : undefined;
  return (
    <aside className="dock">
      <div className="dock-head">
        <DockFilter query={filter} onChange={setFilter} />
        <button
          className="dock-collapse"
          onClick={props.onToggleCollapsed}
          title="Collapse the dock to a spine"
          aria-label="Collapse dock"
        >
          ⟩
        </button>
      </div>
      <div className="sr-only" role="status">
        {query && `${params.length} parameters, ${rows.length} objects match`}
      </div>
      <Section
        title="Parameters"
        count={count(params.length, props.params.length)}
        open={props.paramsOpen}
        onToggle={props.onToggleParams}
      >
        {hasParams ? (
          <CustomizerPanel
            params={params}
            query={query}
            overrides={props.overrides}
            onChange={props.onChange}
            onReset={props.onReset}
            presets={props.presets}
            onApplyPreset={props.onApplyPreset}
            onSavePreset={props.onSavePreset}
            onDeletePreset={props.onDeletePreset}
            onImportPresets={props.onImportPresets}
            onExportPresets={props.onExportPresets}
          />
        ) : (
          <div className="dock-empty">This script has no parameters.</div>
        )}
      </Section>
      <Section
        title="Objects"
        count={count(rows.length, props.objects.rows.length)}
        open={props.objectsOpen}
        onToggle={props.onToggleObjects}
      >
        <ObjectsPanel objects={props.objects} rows={rows} query={query} />
      </Section>
      <Section
        title="Model"
        open={props.modelOpen}
        onToggle={props.onToggleModel}
      >
        <ModelPanel model={props.model} />
      </Section>
    </aside>
  );
}
