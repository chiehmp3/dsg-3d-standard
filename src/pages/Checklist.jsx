import { useEffect, useMemo, useState } from 'react';
import { Checkbox, Button, Collapse, Progress, Alert, Tag } from 'antd';
import { ReloadOutlined, CloudUploadOutlined } from '@ant-design/icons';
import { StageBar, FIRST_STAGE, STAGES } from '../components/StageBar';

// 勾選狀態與目前階段記在這個瀏覽器，重新整理或切頁再回來都還在
const DONE_KEY = 'dsg-checklist-done';
const STAGE_KEY = 'dsg-checklist-stage';

// 「依階段」的項目：點不同階段時，項目下方顯示該階段要做到的程度。
// 用標題關鍵字對應，資料庫的項目文字不用改。
const STAGE_DEPENDENT = ['構造符合該樣品階段', '依其開發階段建到適當程度'];
const STAGE_REQ = {
  PROTO: '照 3D 規範進行',
  FIT: '細節依急迫程度決定，至少要上車線',
  JSS: '細節依急迫程度決定，至少要上車線',
  PP: '細節依急迫程度決定，至少要上車線',
  CRS: '要做完整細節（客人要看外觀）',
  PLACEMENT: '要做完整細節（客人要看外觀）',
};

const UPLOAD_SLUG = 'upload';
const isHeader = (e) => /^【.*】$/.test(e.title);

function loadJSON(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

// 依【標題】把項目切成段落
function buildGroups(items) {
  const groups = [];
  let cur = null;
  items.forEach((e) => {
    if (isHeader(e)) { cur = { key: String(e.id), name: e.title.replace(/^【|】$/g, ''), items: [] }; groups.push(cur); return; }
    if (!cur) { cur = { key: 'ungrouped', name: '', items: [] }; groups.push(cur); }
    cur.items.push(e);
  });
  return groups.filter((g) => g.items.length);
}

export default function ChecklistPage({ section, data, onOpen }) {
  const items = useMemo(
    () => data.entries.filter((e) => e.section_id === section.id).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)),
    [data.entries, section.id],
  );
  const groups = useMemo(() => buildGroups(items), [items]);
  const total = groups.reduce((n, g) => n + g.items.length, 0);

  const [stage, setStage] = useState(() => {
    const s = loadJSON(STAGE_KEY, FIRST_STAGE);
    return STAGES.some((x) => x.key === s) ? s : FIRST_STAGE;
  });
  const [done, setDone] = useState(() => loadJSON(DONE_KEY, {}));
  const [open, setOpen] = useState(() => groups.map((g) => g.key));

  useEffect(() => { localStorage.setItem(DONE_KEY, JSON.stringify(done)); }, [done]);
  useEffect(() => { localStorage.setItem(STAGE_KEY, JSON.stringify(stage)); }, [stage]);

  const toggle = (id) => setDone((d) => ({ ...d, [id]: !d[id] }));
  const doneCount = groups.reduce((n, g) => n + g.items.filter((e) => done[e.id]).length, 0);
  const allDone = total > 0 && doneCount === total;
  const uploadSection = data.sections.find((s) => s.slug === UPLOAD_SLUG);
  const stageLabel = STAGES.find((s) => s.key === stage)?.label;

  const renderItem = (e) => {
    const checked = !!done[e.id];
    const stageDep = STAGE_DEPENDENT.some((k) => e.title.includes(k));
    return (
      <div key={e.id} onClick={() => toggle(e.id)}
        style={{
          display: 'flex', alignItems: 'flex-start', gap: 10, padding: '11px 14px', marginBottom: 6,
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, cursor: 'pointer',
          opacity: checked ? 0.5 : 1,
        }}>
        <Checkbox checked={checked} onClick={(ev) => ev.stopPropagation()} onChange={() => toggle(e.id)} />
        <div style={{ flex: 1 }}>
          <span style={{ textDecoration: checked ? 'line-through' : 'none' }}>{e.title}</span>
          {e.content && <div className="page-desc">{e.content}</div>}
          {stageDep && STAGE_REQ[stage] && (
            <div className="checklist-stage-req">
              <Tag color="green" bordered={false} style={{ marginRight: 6 }}>{stageLabel}</Tag>
              {STAGE_REQ[stage]}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div>
      <p className="page-desc" style={{ marginBottom: 14 }}>送出 3D 樣品到 CLO-SET 前，先選這款的開發階段，再依序確認以下項目。</p>

      <StageBar value={stage} onChange={setStage} enableAll />

      <div className="checklist-progress">
        <span style={{ color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
          已確認 <b style={{ color: 'var(--brand)' }}>{doneCount}</b> / {total}
        </span>
        <Progress percent={total ? Math.round((doneCount / total) * 100) : 0} showInfo={false}
          strokeColor="var(--brand)" style={{ flex: 1, margin: 0 }} />
      </div>

      {allDone && (
        <Alert type="success" showIcon style={{ marginBottom: 16 }}
          message="全部確認完成，可以上傳 CLO-SET"
          action={uploadSection && onOpen ? (
            <Button size="small" type="primary" icon={<CloudUploadOutlined />} onClick={() => onOpen(UPLOAD_SLUG)}>
              前往{uploadSection.name}
            </Button>
          ) : null} />
      )}

      <Collapse
        ghost
        className="checklist-groups"
        activeKey={open}
        onChange={(k) => setOpen(Array.isArray(k) ? k : [k])}
        items={groups.map((g) => {
          const n = g.items.filter((e) => done[e.id]).length;
          return {
            key: g.key,
            label: (
              <span className="checklist-group-head">
                {g.name || '其他'}
                <Tag color={n === g.items.length ? 'green' : 'default'} bordered={false} style={{ marginLeft: 8 }}>
                  {n} / {g.items.length}
                </Tag>
              </span>
            ),
            children: g.items.map(renderItem),
          };
        })}
      />

      <Button icon={<ReloadOutlined />} onClick={() => setDone({})} style={{ marginTop: 16 }}>重置所有勾選</Button>
    </div>
  );
}
