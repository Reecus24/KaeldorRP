import { de } from "@/lib/i18n";
import {useCallback,useEffect,useState} from "react";
import {createPortal} from "react-dom";
import {api,errMessage} from "@/lib/api";
import {JsonModal} from "./shared";
import {Spinner} from "@/components/game/primitives";
import {Plus,Code,Save,Dice5,Trash2} from "lucide-react";
import {toast} from "sonner";
import "@/combat.css";

const titles={combat_encounters:"Encounters & army battles",combat_enemies:"NPCs & animals",combat_actions:"Player actions",combat_outcomes:"Picker outcomes",army_units:"Army units"};
function fields(value,path=[]) {
    return Object.entries(value).flatMap(([key,v])=>{
        const p=[...path,key];
        if(key==="id"||Array.isArray(v)||v===null)return [];
        if(typeof v==="object")return fields(v,p);
        return [{path:p,value:v}];
    });
}
function changed(value,path,v){const next=JSON.parse(JSON.stringify(value));let part=next;for(const key of path.slice(0,-1))part=part[key];part[path.at(-1)]=v;return next;}

export default function CombatStudio({kind="combat_encounters"}) {
    const [rows,setRows]=useState(null),[templates,setTemplates]=useState({}),[edit,setEdit]=useState(null),[json,setJson]=useState(null),[isNew,setIsNew]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState(""),[remove,setRemove]=useState(false);
    const [encounters,setEncounters]=useState([]),[actions,setActions]=useState([]),[preview,setPreview]=useState(null),[sample,setSample]=useState({encounter_id:"",action_id:"",skill_level:1,health:100,energy:100,equipment_power:0});
    const load=useCallback(async()=>{try{const r=await Promise.all([api.get(`/admin/content/${kind}`),api.get("/admin/combat/templates"),api.get("/admin/content/combat_encounters"),api.get("/admin/content/combat_actions")]);setRows(r[0].data);setTemplates(r[1].data);setEncounters(r[2].data);setActions(r[3].data);setSample(s=>({...s,encounter_id:s.encounter_id||r[2].data[0]?.id||"",action_id:s.action_id||r[3].data[0]?.id||""}));}catch(e){setError(errMessage(e));}},[kind]);
    useEffect(()=>{load();setEdit(null);setJson(null);setPreview(null);},[load]);
    const save=async value=>{setBusy(true);setError("");try{await (isNew?api.post(`/admin/content/${kind}`,value):api.put(`/admin/content/${kind}/${value.id}`,value));setEdit(null);setJson(null);setPreview(null);setNotice("Saved. New encounters use these rules; existing encounters keep their snapshot.");await load();}catch(e){setError(errMessage(e));toast.error(de(errMessage(e)));}finally{setBusy(false);}};
    if(!rows)return error?<p role="alert">{de(error)}</p>:<Spinner/>;
    const selectedEncounter=encounters.find(e=>e.id===sample.encounter_id);
    return <section className="combat-studio"><h2>{de(titles[kind])}</h2><p>{de("Create your own opponents, combat approaches, result pools and army compositions. Numeric values are editable below; Advanced JSON also edits lists, moves, phases, prerequisites and future fields.")}</p>
        <p>{de("Weights are relative within the success or setback pool. Weight 0 excludes an outcome; an empty pool never receives a fallback result. Deleting a referenced entry blocks new encounters until you repair the reference. Existing fights keep a complete snapshot.")}</p>
        <details><summary>{de("Units & rule guide")}</summary><p>{de("Health, energy, morale, cohesion and supply use 0–100. Chances use 0–1. Cooldowns and captivity use game minutes. Damage and counter effects multiply damage; guard absorbs damage and reduces hit chance; support adds to the recipient's next success chance. Coins are a single shared victory pool; item rewards are distributed once.")}</p><p>{de("Gameplay Tuning → Config → combat controls skill and gear influence, damage mitigation, action XP, party size and army pressure. turn_timeout_seconds uses real seconds (0 waits for both players); session_minutes caps real encounter time. Missing turns use the defend action, or hold position if that action is unavailable. Army phase rounds must add up to max_rounds. Infirmary recovery remains in the hospital settings.")}</p></details>
        {error&&<div className="combat-error" role="alert">{de(error)}</div>}{notice&&<p role="status">{de(notice)}</p>}
        <div className="studio-toolbar"><button disabled={busy} onClick={()=>{setIsNew(true);setRemove(false);setEdit({...templates[kind],id:`custom_${crypto.randomUUID().slice(0,8)}`,name:"Neue Vorlage"});setNotice("");}}><Plus size={15}/>{de("New template")}</button></div>
        {edit&&<div className="studio-edit"><h2>{de(isNew?"New template":edit.name)}</h2>{de(isNew?<label>{de("Unique ID")}<input aria-label={de("Unique ID")} value={edit.id} onChange={e=>setEdit({...edit,id:e.target.value})}/></label>:<small>{de("ID: ")}{edit.id}</small>)}
            <div className="studio-fields">{fields(edit).map(f=><label key={f.path.join(".")}>{de(f.path.join(" · ").replaceAll("_"," "))}<input aria-label={de(f.path.join(" · ").replaceAll("_"," "))} type={typeof f.value==="boolean"?"checkbox":typeof f.value==="number"?"number":"text"} step="any" {...(typeof f.value==="boolean"?{checked:f.value}:{value:f.value})} onChange={e=>setEdit(changed(edit,f.path,typeof f.value==="boolean"?e.target.checked:typeof f.value==="number"?Number(e.target.value):e.target.value))}/></label>)}</div>
            <div className="studio-toolbar"><button className="primary" disabled={busy} onClick={()=>save(edit)}><Save size={15}/>{de("Save template")}</button><button disabled={busy} onClick={()=>setJson(edit)}><Code size={15}/>{de("Advanced JSON")}</button><button disabled={busy} onClick={()=>setEdit(null)}>{de("Cancel")}</button>{!isNew&&<button disabled={busy} onClick={()=>setRemove(true)}><Trash2 size={15}/>{de("Delete")}</button>}</div>
            {remove&&<div><p>{de("Delete ")}{edit.name}{de("? Referencing encounter templates will need to be updated. Existing fights keep their rules.")}</p><button disabled={busy} onClick={async()=>{setBusy(true);try{await api.delete(`/admin/content/${kind}/${edit.id}`);setEdit(null);setRemove(false);await load();}catch(e){setError(errMessage(e));}finally{setBusy(false);}}}>{de("Confirm deletion")}</button></div>}
        </div>}
        <div className="studio-list">{rows.map(r=><article key={r.id}><h3>{r.name}</h3><small>{r.id} · {de(r.active===false?"Disabled":"Enabled")}{de(r.weight!=null?` · weight ${r.weight}`:"")}</small><p>{de(r.description||"Editable army unit statistics")}</p><button disabled={busy} onClick={()=>{setEdit(JSON.parse(JSON.stringify(r)));setIsNew(false);setRemove(false);setNotice("");}}>{de("Edit template")}</button></article>)}</div>{!rows.length&&<p>{de("This collection is intentionally empty. Add a template to use it again.")}</p>}
        <section className="studio-preview"><h2><Dice5 size={19}/>{de("Test the odds")}</h2><p>{de("This preview uses saved rules and the same calculation as live combat. It changes no character, battle or reward.")}</p><div className="studio-fields"><label>{de("Encounter")}<select aria-label={de("Preview encounter")} value={sample.encounter_id} onChange={e=>{setSample({...sample,encounter_id:e.target.value});setPreview(null);}}>{encounters.map(e=><option key={e.id} value={e.id}>{e.name}</option>)}</select></label><label>{de("Action")}<select aria-label={de("Preview action")} value={sample.action_id} onChange={e=>setSample({...sample,action_id:e.target.value})}>{actions.filter(a=>selectedEncounter?.actions.includes(a.id)).map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>{["skill_level","health","energy","equipment_power"].map(k=><label key={k}>{de(k.replaceAll("_"," "))}<input aria-label={de(`Preview ${k}`)} type="number" value={sample[k]} onChange={e=>setSample({...sample,[k]:Number(e.target.value)})}/></label>)}</div><button disabled={busy} onClick={async()=>{setError("");try{setPreview((await api.post("/admin/combat/preview",sample)).data);}catch(e){setError(errMessage(e));}}}>{de("Calculate picker")}</button>{preview&&<div><p>{de("Success chance: ")}{de(Math.round(preview.success*100))}%</p><ul className="combat-odds">{preview.outcomes.map(o=><li key={o.id}><span>{o.name}</span><b>{de(Math.round(o.chance*1000)/10)}%</b></li>)}</ul></div>}</section>
        {de(json&&createPortal(<JsonModal open title={de(titles[kind])} initial={json} onClose={()=>!busy&&setJson(null)} onSave={v=>!busy&&save(v)}/>,document.body))}
    </section>;
}
