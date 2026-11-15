import {useCallback,useEffect,useRef,useState} from "react";
import {Link} from "react-router-dom";
import {Swords,Shield,Flag,Users,ScrollText,ArrowRight,Dice5,MapPin} from "lucide-react";
import {api,errMessage} from "@/lib/api";
import {useGame} from "@/context/GameContext";
import {Spinner} from "@/components/game/primitives";
import "@/combat.css";

const pct=n=>`${Math.round(n*100)}%`;
const n=v=>Math.round((v??0)*10)/10;
export function CombatMeter({label,value,max=100,tone=""}) {
    return <div className={`combat-meter ${tone}`}><span>{label}<b>{n(value)} / {n(max)}</b></span><progress aria-label={label} value={Math.max(0,value)} max={max||1}/></div>;
}
function Army({battle}) {
    const a=battle.army;if(!a)return null;
    return <section className="combat-army"><div className="combat-heading"><Flag/><div><small>THE BATTLEFIELD · {battle.phase?.name}</small><h2>{a.result?`Army ${a.result}`:"Hold your place in the story"}</h2></div></div>
        <CombatMeter label="Your company's objective" value={a.progress} max={battle.definition.army.objective_target} tone="gold"/>
        <div className="combat-two">{[["friendly","Your army"],["enemy","Opposing army"]].map(([key,title])=><div key={key}><h3>{title} · strength {n(a[key].strength)}</h3><CombatMeter label={`${title} morale`} value={a[key].morale}/><p>Supply {n(a[key].supply)} · Cohesion {n(a[key].cohesion)}</p><small>{a[key].units.map(u=>`${u.count} ${u.name}`).join(" · ")}</small></div>)}</div>
        <p>A successful personal objective can cover an army's withdrawal. Your task and the army's result are recorded separately.</p></section>;
}
function Chronicle({log=[]}) {
    return <ol className="combat-log">{[...log].reverse().map((l,i)=><li key={`${l.at}-${i}`}><span>ROUND {l.round}</span><p>{l.message}</p>{l.description&&<small>{l.description}</small>}{l.roll!=null&&<small>Roll {n(l.roll*100)} / 100 · success chance {pct(l.success_chance)}</small>}</li>)}</ol>;
}

export default function Combat() {
    const {refresh}=useGame();
    const [data,setData]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false),[tab,setTab]=useState("encounters"),[enemy,setEnemy]=useState(""),[ally,setAlly]=useState(""),[selected,setSelected]=useState(""),[confirm,setConfirm]=useState(false),[filter,setFilter]=useState("here");
    const seq=useRef(0),previousBattle=useRef(null);
    const load=useCallback(async()=>{const request=++seq.current;try{const r=await api.get("/combat");if(request===seq.current){if(previousBattle.current&&!r.data.battle)setTab("reports");previousBattle.current=r.data.battle?.id;setData(r.data);}}catch(e){if(request===seq.current)setError(errMessage(e));}},[]);
    useEffect(()=>{load();const t=setInterval(load,3000),counter=seq;return()=>{clearInterval(t);counter.current++;};},[load]);
    const run=async(path,body={})=>{setBusy(true);setError("");try{await api.post(path,body);setConfirm(false);setSelected("");await refresh();await load();}catch(e){setError(errMessage(e));await load();}finally{setBusy(false);}};
    if(!data)return error?<div role="alert">{error}<button onClick={load}>Retry</button></div>:<Spinner/>;
    const b=data.battle,me=b?.members.find(m=>m.id===data.player_id),ready=b?.ready.includes(data.player_id);
    const enemies=b?.enemies.filter(e=>e.status==="active")||[];
    const target=enemies.find(e=>e.key===enemy)||enemies[0]||b?.enemies[0];
    const companion=b?.members.find(m=>m.id===ally&&m.status==="active")||me;
    const choice=b?.actions.find(a=>a.id===selected),forecast=choice?.forecasts[target?.key];
    const remaining=b?.deadline?Math.max(0,Math.ceil((new Date(b.deadline)-Date.now())/1000)):null;
    const entries=data.encounters.filter(e=>filter==="all"||!e.regions.length||e.regions.includes(data.region));
    return <main className="combat-page">
        <header className="combat-title"><div><small>KAELDOR · STEEL, COURAGE & CHANCE</small><h1>Combat & Battles</h1><p>Your choices shape the odds. Your companion shares the consequences.</p></div><Link to="/world"><MapPin size={17}/>Return to the world</Link></header>
        {error&&<div className="combat-error" role="alert">{error}</div>}
        {b?<>
            <section className="combat-scene"><div className="combat-heading"><Swords size={30}/><div><small>{b.definition.mode==="army"?"ARMY ENGAGEMENT":"SHARED ENCOUNTER"} · {b.definition.terrain}</small><h2>{b.definition.name}</h2></div><span className="combat-badge">{b.status==="lobby"?"Gathering party":`Round ${b.round} / ${b.definition.max_rounds}`}</span></div><p>{b.definition.description}</p>
                {b.status==="lobby"?<div className="combat-lobby"><p><Users size={17}/>{b.members.map(m=>m.name).join(" & ")} · {b.members.length}/{b.max_players} players</p><p>Your companion can join from Combat & Battles at the same location. The host may also begin alone.</p><div className="combat-buttons">{b.host_id===data.player_id&&<button className="primary" disabled={busy} onClick={()=>run(`/combat/${b.id}/begin`)}>Begin encounter <ArrowRight size={16}/></button>}<button disabled={busy} onClick={()=>run(`/combat/${b.id}/leave`)}>Disband party</button></div><small>Disbanding closes this lobby for everyone; the encounter cooldown remains.</small></div>:<><div className="combat-round-state" aria-live="polite">{me?.status!=="active"?`You are ${me?.status}. Watch your companion finish the encounter.`:ready?"Your action is committed. Waiting for your companion…":"Choose your approach for this round."}{remaining!=null&&<span>{remaining}s until missing actions auto-defend</span>}{remaining==null&&<span>No turn timer; the party waits for both choices.</span>}</div><small>Support resolves before other actions. Unavailable automatic defence holds position. Session ends at {new Date(b.expires_at).toLocaleTimeString()}.</small></>}
            </section>
            {b.status!=="lobby"&&<><Army battle={b}/><div className="combat-field"><section className="combat-sides"><h2><Shield size={18}/>Your party</h2>{b.members.map(m=><article className="combat-fighter" key={m.id}><div><h3>{m.name}{m.id===data.player_id?" · you":""}</h3><span>{m.status!=="active"?m.status:b.ready.includes(m.id)?"Ready":"Choosing"}</span></div><CombatMeter label={`${m.name} health`} value={m.health}/><CombatMeter label={`${m.name} energy`} value={m.energy} tone="gold"/><small>Armor {n(m.armor)} · weapon power {n(m.weapon_power)}</small></article>)}
                <h2><Swords size={18}/>Opponents</h2>{b.enemies.map(e=><button aria-pressed={target?.key===e.key} disabled={e.status!=="active"} className={`combat-fighter enemy ${target?.key===e.key?"selected":""}`} key={e.key} onClick={()=>setEnemy(e.key)}><div><h3>{e.name}</h3><span>{e.status}</span></div><CombatMeter label={`${e.name} health`} value={e.health} max={e.max_health} tone="red"/><CombatMeter label={`${e.name} resolve`} value={e.morale}/><small>{e.description}</small></button>)}</section>
                <section className="combat-decisions"><div className="combat-heading"><Dice5/><div><small>THE COMBAT PICKER</small><h2>What do you do?</h2></div></div><p>Target: <strong>{target?.name}</strong>. Select an approach to inspect its possible results.</p>
                    <div className="combat-action-grid">{b.actions.map(a=>{const f=a.forecasts[target?.key],reason=a.reasons[target?.key];return <button className={selected===a.id?"selected":""} key={a.id} aria-pressed={selected===a.id} onClick={()=>setSelected(a.id)}><strong>{a.name}</strong><span>{pct(f?.success||0)} success · {a.energy_cost} energy</span>{reason&&<small>{reason}</small>}</button>;})}</div>
                    {choice&&forecast&&<div className="combat-choice"><h3>{choice.name}</h3><p>{choice.description}</p>{choice.target==="ally"&&<label>Who receives your help?<select value={companion?.id||""} onChange={e=>setAlly(e.target.value)}>{b.members.filter(m=>m.status==="active").map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select></label>}
                        <ul className="combat-odds">{forecast.outcomes.map(o=><li key={o.id}><span>{o.name}<small>{o.description}</small><small>{Object.entries(o.effects).map(([k,v])=>`${k.replaceAll("_"," ")}: ${v}`).join(" · ")||"No additional effect"}</small></span><b>{pct(o.chance)}</b></li>)}</ul>
                        <details><summary>Why these odds?</summary><p>{Object.entries(forecast.modifiers).map(([k,v])=>`${k}: ${v>=0?"+":""}${n(v*100)}%`).join(" · ")}</p><p>Damage effects multiply the action's base damage plus equipped weapon contribution. Armor reduces incoming damage. Skills and equipment are fixed for this encounter.</p></details>
                        <button className="primary" disabled={busy||ready||me?.status!=="active"||!!choice.reasons[target?.key]} onClick={()=>run(`/combat/${b.id}/act`,{round:b.round,action_id:choice.id,enemy_id:target?.key,ally_id:companion?.id})}>Commit {choice.name.toLowerCase()} <Dice5 size={16}/></button>
                    </div>}
                    {!choice&&<p className="combat-hint">Choose an approach above. No roll happens until you commit.</p>}
                    <div className="combat-exit"><Link to="/world">Open RP chat</Link>{me?.status==="active"&&(!confirm?<button disabled={busy} onClick={()=>setConfirm(true)}>Surrender this encounter</button>:<div><p>You give up your reward and accept this encounter's defeat consequences. Your companion may continue.</p><button disabled={busy} onClick={()=>run(`/combat/${b.id}/leave`)}>Confirm surrender</button><button onClick={()=>setConfirm(false)}>Keep fighting</button></div>)}</div>
                </section></div><details className="combat-chronicle" open><summary><ScrollText size={17}/>Battle chronicle</summary><Chronicle log={b.log}/></details></>}
        </>:<>
            <div className="combat-tabs" role="tablist" aria-label="Combat sections">{[["encounters","Find an encounter"],["reports","Battle chronicle"]].map(([key,label])=><button key={key} role="tab" aria-selected={tab===key} onClick={()=>setTab(key)}>{label}</button>)}</div>
            {tab==="encounters"?<>
                {data.lobbies.length>0&&<section className="combat-invitations"><h2><Users/>A companion is gathering a party</h2>{data.lobbies.map(l=><div key={l.id}><p><strong>{l.name}</strong> · {l.host} · {l.players}/{l.max_players}</p><button disabled={busy||l.players>=l.max_players} onClick={()=>run(`/combat/${l.id}/join`)}>Join party</button></div>)}</section>}
                <div className="combat-catalog-heading"><p>Prepare equipment before entering. Each encounter may be played alone or together.</p><label>Show<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="here">At my location</option><option value="all">Across the realm</option></select></label></div>
                <div className="combat-catalog">{entries.map(e=><article key={e.id} data-testid={`combat-${e.id}`}><span className="combat-badge">{e.mode==="army"?"Army battle":"Encounter"}</span><h2>{e.name}</h2><p>{e.description}</p><dl><div><dt>Terrain</dt><dd>{e.terrain}</dd></div><div><dt>Length</dt><dd>Up to {e.max_rounds} rounds</dd></div><div><dt>Shared spoils</dt><dd>{e.rewards.coins} coins total</dd></div><div><dt>Victory</dt><dd>{e.rewards.xp} XP each</dd></div></dl><small>Defeat: {e.defeat.health} health · lose {pct(e.defeat.coins_fraction)} carried coins · {e.defeat.captivity_minutes} game minutes confined. Combat injuries persist.</small><button className="primary" disabled={busy||!!e.reason} onClick={()=>run("/combat/create",{encounter_id:e.id})}>Prepare encounter <ArrowRight size={16}/></button>{e.reason&&<small className="combat-reason">{e.reason}</small>}</article>)}</div>{!entries.length&&<p>No encounters are posted here. Explore another location or ask the Owner to add one.</p>}
            </>:<div className="combat-reports">{!data.reports.length&&<p>Your first encounter will begin this chronicle.</p>}{data.reports.map(r=><details key={r.encounter_id}><summary><span><strong>{r.name}</strong><small>{new Date(r.at).toLocaleString()} · {r.rounds} rounds</small></span><b>{r.result}</b></summary><p>{n(r.coins)} coins · {r.xp} XP · {r.renown} renown{Object.keys(r.items).length?` · Loot: ${Object.entries(r.items).map(([k,v])=>`${v} ${k}`).join(", ")}`:""}</p>{r.army&&<p>Army: {r.army.result} · personal objective: {r.army.objective_won?"secured":"lost"}</p>}<Chronicle log={r.log}/></details>)}</div>}
        </>}
    </main>;
}
