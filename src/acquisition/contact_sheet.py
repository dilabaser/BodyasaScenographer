"""
contact_sheet.py — Batch Workflow v2, stage 3: build a local review gallery from a discovery manifest.

    python -m src.acquisition.contact_sheet AOS-BAT-00001

Writes data/catalogue/batches/<batch>/review/contact_sheet.html (open it in your browser).
Thumbnails are loaded from the providers' own thumbnail URLs when you open the page (nothing stored).
Your decisions are kept in the browser while you work and exported with "Export decisions" as
decisions_<batch>.json, which you save into data/catalogue/batches/<batch>/review/.

Decisions:  select · select+accept · maybe · contextual · reject (with reason)
Reference-only candidates (unclear rights) cannot be selected for download.
"""

from __future__ import annotations

import csv
import json
import sys

from src.catalogue import catalogue_io as io

PAGE = r"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Contact sheet __BATCH__</title>
<style>
:root{--bg:#f6f5f2;--card:#fff;--ink:#1d1d1b;--muted:#6b6a66;--line:#dedbd4;--sel:#2f7d4f;--acc:#1f5fa8;--may:#b7791f;--ctx:#6b5ca5;--rej:#b23b3b}
@media (prefers-color-scheme:dark){:root{--bg:#171716;--card:#22221f;--ink:#ecebe7;--muted:#a3a19b;--line:#3a3935}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.45 system-ui,Segoe UI,Arial,sans-serif;padding:0 16px 40px}
header{position:sticky;top:0;background:var(--bg);padding:12px 0;border-bottom:1px solid var(--line);z-index:5}
h1{font-size:18px;margin:0 0 6px}.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
select,input,button{font:inherit;padding:5px 9px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink)}
button{cursor:pointer}button.primary{background:var(--acc);color:#fff;border-color:var(--acc)}
.help{color:var(--muted);font-size:12px;margin-top:6px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px;margin-top:14px}
.card{background:var(--card);border:2px solid var(--line);border-radius:10px;overflow:hidden;display:flex;flex-direction:column}
.card.focus{outline:3px solid var(--acc);outline-offset:2px}
.card[data-d=select]{border-color:var(--sel)}.card[data-d=select_accept]{border-color:var(--acc)}
.card[data-d=maybe]{border-color:var(--may)}.card[data-d=contextual]{border-color:var(--ctx)}.card[data-d=reject]{border-color:var(--rej);opacity:.55}
.thumb{aspect-ratio:4/3;background:#00000010;display:flex;align-items:center;justify-content:center}
.thumb img{max-width:100%;max-height:100%;object-fit:contain}
.body{padding:9px 10px;display:flex;flex-direction:column;gap:4px;flex:1}
.t{font-weight:600}.m{color:var(--muted);font-size:12px}
.badges{display:flex;flex-wrap:wrap;gap:4px}.b{font-size:11px;padding:1px 6px;border-radius:9px;background:#00000012}
.b.ok{background:#2f7d4f22;color:var(--sel)}.b.ref{background:#b23b3b22;color:var(--rej)}.b.acc{background:#1f5fa822;color:var(--acc)}.b.dup{background:#b7791f22;color:var(--may)}
.actions{display:flex;flex-wrap:wrap;gap:4px;padding:8px 10px;border-top:1px solid var(--line)}
.actions button{padding:3px 7px;font-size:12px}.actions button.on{color:#fff}
.actions button.on[data-v=select]{background:var(--sel)}.actions button.on[data-v=select_accept]{background:var(--acc)}
.actions button.on[data-v=maybe]{background:var(--may)}.actions button.on[data-v=contextual]{background:var(--ctx)}.actions button.on[data-v=reject]{background:var(--rej)}
.actions button:disabled{opacity:.35;cursor:not-allowed}
textarea{width:100%;font:inherit;font-size:12px;border:1px solid var(--line);border-radius:6px;background:var(--card);color:var(--ink);padding:4px}
a{color:var(--acc)}
</style></head><body>
<header><h1>Contact sheet — __BATCH__ <span class="m">(__N__ candidates · metadata only, nothing downloaded)</span></h1>
<div class="bar">
 <label>Category <select id="fcat"><option value="">all</option>__CATS__</select></label>
 <label>Eligibility <select id="felig"><option value="">all</option>__ELIGS__</select></label>
 <label>Proposal <select id="fprop"><option value="">all</option><option>select</option><option>needs_judgement</option><option>contextual</option><option>reject</option></select></label>
 <label>Decision <select id="fdec"><option value="">all</option><option value="none">undecided</option><option>select</option><option>select_accept</option><option>maybe</option><option>contextual</option><option>reject</option></select></label>
 <label>Reviewer <input id="reviewer" value="project designer" size="16"></label>
 <button id="applyprop">Apply proposals to undecided</button>
 <label>Visible cards → <select id="bulk"><option value="">choose…</option><option>select</option><option>maybe</option><option>contextual</option><option>reject</option></select></label>
 <button id="bulkgo">Apply to visible</button>
 <span id="progress" class="m"></span>
 <button class="primary" id="export">Export decisions</button>
</div>
<div class="help">Click a card, then: <b>S</b> select · <b>A</b> select + accept if acquisition succeeds · <b>M</b> maybe · <b>C</b> contextual (reference only) · <b>R</b> reject · <b>←/→</b> move.
Reference-only items (unclear rights in the depicted work) cannot be selected for download.
Decisions are kept in this browser; <b>Export decisions</b> saves <code>decisions___BATCH__.json</code> — put it in the batch's <code>review/</code> folder.</div>
</header>
<div class="grid" id="grid"></div>
<script type="application/json" id="data">__DATA__</script>
<script>
const BATCH="__BATCH__", rows=JSON.parse(document.getElementById('data').textContent);
const KEY="decisions_"+BATCH; let state={}; try{state=JSON.parse(localStorage.getItem(KEY)||"{}")}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}};
const LABEL={select:"Select",select_accept:"Select+accept",maybe:"Maybe",contextual:"Contextual",reject:"Reject"};
const grid=document.getElementById('grid'); let focus=0;
function badge(t,c){return `<span class="b ${c||''}">${t}</span>`}
function esc(s){return String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))}
function render(){
 const fc=fcat.value, fe=felig.value, fd=fdec.value; grid.innerHTML="";
 rows.forEach((r,i)=>{
  const d=(state[r.cand_id]||{}).decision||"";
  if(fc&&r.category!==fc)return; if(fe&&r.download_eligibility!==fe)return;
  if(fd==="none"&&d)return; if(fd&&fd!=="none"&&d!==fd)return; if(fprop.value&&r.proposed_action!==fprop.value)return;
  const ref=r.download_eligibility==="reference_only";
  const el=document.createElement('div'); el.className="card"+(i===focus?" focus":""); el.dataset.d=d; el.dataset.i=i;
  el.innerHTML=`<div class="thumb">${r.thumbnail_url?`<img loading="lazy" src="${esc(r.thumbnail_url)}" alt="thumbnail of ${esc(r.title)}" data-i="${i}" data-f="0">`:'<span class="m">no thumbnail</span>'}</div>
  ${(r.media_type||'').startsWith('audio')?`<audio controls preload="none" style="width:100%" src="${esc(r.media_url)}"></audio>`:''}
  ${(r.media_type||'').startsWith('video')?`<div class="m" style="padding:2px 10px">▶ video — play on the <a href="${esc(r.page_url)}" target="_blank" rel="noopener">source page</a></div>`:''}
  <div class="body"><div class="m">${esc(r.cand_id)} · ${esc(r.category)} ${esc(r.category_label)}</div>
  <div class="t">${esc(r.title)}</div><div class="m">${esc(r.creator)}${r.date?" · "+esc(r.date):""}</div>
  <div class="m">${esc(r.medium_or_classification).slice(0,140)}</div>
  <div class="badges">${badge(esc(r.provider))}${badge(esc(r.licence))}${badge(esc(r.download_eligibility),ref?'ref':(r.download_eligibility==='eligible'?'ok':'acc'))}
  ${r.duplicate_flag?badge(esc(r.duplicate_flag)+" "+esc(r.duplicate_of),'dup'):''}${r.est_size_bytes?badge((r.est_size_bytes/1e6).toFixed(1)+" MB"):''}
  ${r.width_px?badge(esc(r.width_px)+"×"+esc(r.height_px)):''}</div>
  <div class="m"><b>Proposed: ${esc(r.proposed_action)}</b> — ${esc(r.proposal_reason)}${r.auto_flag?` · <span class="b dup">${esc(r.auto_flag)}</span>`:''}</div>
  ${r.quality_flag?`<div class="m"><span class="b ${r.quality_flag==='relevant'?'ok':(r.quality_flag==='weak'?'dup':'ref')}">Claude (metadata only): ${esc(r.quality_flag)}</span> ${esc(r.research_type)} — ${esc(r.quality_note)}</div>`:''}
  <div class="m">Rights in depicted work: ${esc(r.underlying_work_rights)} · ${esc(r.eligibility_reason)}</div>
  <div class="m">Why: ${esc(r.relevance_note)} (query “${esc(r.query)}”) · suggested family: ${esc(r.family_suggestion)}</div>
  <div class="m"><a href="${esc(r.page_url)}" target="_blank" rel="noopener">source page</a></div>
  <textarea rows="2" placeholder="note / tags (optional)">${esc((state[r.cand_id]||{}).note||"")}</textarea></div>
  <div class="actions">${Object.keys(LABEL).map(v=>`<button data-v="${v}" class="${d===v?'on':''}" ${ref&&v.startsWith('select')?'disabled':''}>${LABEL[v]}</button>`).join('')}</div>`;
  el.addEventListener('click',ev=>{focus=i; if(ev.target.dataset.v){decide(i,ev.target.dataset.v)} else if(ev.target.tagName!=='TEXTAREA'&&ev.target.tagName!=='A'){render()}});
  const img=el.querySelector('.thumb img');
  if(img){img.addEventListener('error',()=>{               // try fallbacks, then show a note; card always stays
    const fb=rows[i].thumb_fallbacks||[], k=+img.dataset.f;
    if(k<fb.length){img.dataset.f=k+1; img.src=fb[k]; if(fb[k].startsWith('data:'))img.title='blurred preview from the provider record';}
    else{img.replaceWith(Object.assign(document.createElement('span'),{className:'m',textContent:'thumbnail could not be loaded — open the source page'}));}
  });}
  el.querySelector('textarea').addEventListener('input',ev=>{(state[r.cand_id]=state[r.cand_id]||{}).note=ev.target.value;save()});
  grid.appendChild(el);
 });
 const n=rows.filter(r=>(state[r.cand_id]||{}).decision).length; progress.textContent=`${n} / ${rows.length} decided`;
}
function decide(i,v){const r=rows[i]; if(r.download_eligibility==="reference_only"&&v.startsWith("select"))return;
 const s=state[r.cand_id]=state[r.cand_id]||{}; s.decision=(s.decision===v?"":v);
 if(v==="reject"&&s.decision){const why=prompt("Reason: irrelevant / duplicate / licence / quality / other","irrelevant"); s.reject_reason=why||"unspecified"}
 s.time=new Date().toISOString(); save(); render();}
document.addEventListener('keydown',ev=>{if(ev.target.tagName==='TEXTAREA'||ev.target.tagName==='INPUT')return;
 const k=ev.key.toLowerCase(), map={s:"select",a:"select_accept",m:"maybe",c:"contextual",r:"reject"};
 if(map[k]){decide(focus,map[k])} else if(ev.key==="ArrowRight"){focus=Math.min(rows.length-1,focus+1);render()} else if(ev.key==="ArrowLeft"){focus=Math.max(0,focus-1);render()}});
[fcat,felig,fdec,fprop].forEach(e=>e.addEventListener('change',render));
function setDecision(i,v){const r=rows[i]; if(r.download_eligibility==="reference_only"&&v.startsWith("select"))return false;
 if(v==="select"&&r.download_eligibility.startsWith("restricted"))return false;
 (state[r.cand_id]=state[r.cand_id]||{}).decision=v; state[r.cand_id].time=new Date().toISOString(); return true;}
document.getElementById('applyprop').addEventListener('click',()=>{let n=0;
 rows.forEach((r,i)=>{if((state[r.cand_id]||{}).decision)return; const p=r.proposed_action;
  const v=p==="needs_judgement"?"maybe":p; if(v&&setDecision(i,v)){n++; if(v==="reject")state[r.cand_id].reject_reason="proposal: "+r.proposal_reason;}});
 save(); render(); alert(n+" undecided candidates set from proposals (you can still change any card)");});
document.getElementById('bulkgo').addEventListener('click',()=>{const v=bulk.value; if(!v)return; let n=0;
 let kept=0; [...document.querySelectorAll('.card')].forEach(c=>{const r=rows[+c.dataset.i]; if((state[r.cand_id]||{}).decision){kept++;return;} if(setDecision(+c.dataset.i,v))n++;}); save(); render();
 alert(v+" applied to "+n+" undecided visible cards; "+kept+" existing decisions kept (reference-only/restricted items are never set to 'select')");});
document.getElementById('export').addEventListener('click',()=>{
 const out={batch_id:BATCH,reviewer:reviewer.value,exported:new Date().toISOString(),
  decisions:rows.map(r=>({cand_id:r.cand_id,dedup_key:r.dedup_key,decision:(state[r.cand_id]||{}).decision||"undecided",
   reject_reason:(state[r.cand_id]||{}).reject_reason||"",note:(state[r.cand_id]||{}).note||"",time:(state[r.cand_id]||{}).time||""}))};
 const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:"application/json"}));
 a.download=`decisions_${BATCH}.json`; a.click();});
render();
</script></body></html>
"""


def propose(row: dict) -> tuple[str, str]:
    """Claude's proposed action (a suggestion shown on the card; the designer decides)."""
    flag, elig = row.get("quality_flag", ""), row.get("download_eligibility", "")
    if flag == "irrelevant":
        return "reject", "irrelevant (" + (row.get("quality_note", "")[:60] or "metadata") + ")"
    if flag == "duplicate":
        return "reject", "same work as another candidate/source: " + row.get("quality_note", "")[:80]
    if flag == "rights_unclear":
        return "contextual", "rights in the depicted work unclear: reference only"
    if elig == "reference_only":
        return "contextual", "rights in the depicted work unclear: reference only"
    if elig.startswith("restricted"):
        return "needs_judgement", "non-commercial museum terms: needs your decision on the restricted class"
    if flag in ("weak", "sensitive"):
        return "needs_judgement", f"{flag}: " + row.get("quality_note", "")[:80]
    if row.get("auto_flag"):
        return "select", "eligible; check flag: " + row["auto_flag"]
    return "select", "eligible, licence verified, relevance matched by metadata"


def build(batch_id: str, labels: dict[str, str]) -> str:
    batch_dir = io.CATALOGUE_DIR / "batches" / batch_id
    with open(batch_dir / "discovery" / "discovery_manifest.csv", newline="", encoding="utf-8-sig") as handle:
        rows = list(csv.DictReader(handle))
    notes_path = batch_dir / "review" / "quality_notes.csv"      # optional Claude metadata-based notes
    notes = {}
    if notes_path.exists():
        with open(notes_path, newline="", encoding="utf-8-sig") as handle:
            notes = {n["cand_id"]: n for n in csv.DictReader(handle)}
    for row in rows:
        row["category_label"] = labels.get(row["category"], "")
        note = notes.get(row["cand_id"], {})
        row["research_type"] = note.get("research_type", "")
        row["quality_flag"] = note.get("quality_flag", "")
        row["quality_note"] = note.get("note", "")
        # Fallback image sources, tried in order if the main thumbnail fails to load in the browser
        fallbacks = []
        if row["provider"] == "openverse" and row.get("media_url"):
            fallbacks.append(row["media_url"])               # Openverse thumbnail proxy may fail (HTTP 424)
        if row["provider"] == "aic" and row.get("evidence_path"):
            try:                                              # AIC's own tiny blurred preview (in its API record)
                record = json.loads((io.PROJECT_ROOT / row["evidence_path"]).read_text(encoding="utf-8"))
                lqip = (record.get("thumbnail") or {}).get("lqip", "")
                if lqip.startswith("data:image/"):
                    fallbacks.append(lqip)
            except (OSError, ValueError):
                pass
        row["thumb_fallbacks"] = fallbacks
        row["proposed_action"], row["proposal_reason"] = propose(row)
    cats = "".join(f'<option value="{c}">{c} {labels.get(c, "")}</option>' for c in sorted({r["category"] for r in rows}))
    eligs = "".join(f"<option>{e}</option>" for e in sorted({r["download_eligibility"] for r in rows}))
    data = json.dumps(rows, ensure_ascii=False).replace("</", "<\\/")
    page = (PAGE.replace("__DATA__", data).replace("__CATS__", cats).replace("__ELIGS__", eligs)
            .replace("__N__", str(len(rows))).replace("__BATCH__", batch_id))
    out = batch_dir / "review" / "contact_sheet.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(page, encoding="utf-8")
    return out.relative_to(io.PROJECT_ROOT).as_posix()


def main(argv=None) -> int:
    from src.acquisition.discovery import PLANS
    batch_id = (argv or sys.argv[1:] or [""])[0]
    labels = {k: v["label"] for k, v in PLANS.get(batch_id, {}).get("categories", {}).items()}
    print("Contact sheet:", build(batch_id, labels))
    return 0


if __name__ == "__main__":
    sys.exit(main())
