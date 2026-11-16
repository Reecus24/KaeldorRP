import { de } from "@/lib/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api, errMessage } from "@/lib/api";
import { useGame } from "@/context/GameContext";
import { Panel, SectionTitle, Spinner, Pill } from "@/components/game/primitives";
import { KButton } from "@/components/game/controls";
import { money, realDurationLabel } from "@/lib/helpers";
import { Shield, Swords, ScrollText, ArrowRight, Flag, Heart, Clock3, Backpack } from "lucide-react";

export default function Realm() {
    const { player, state, act } = useGame();
    const [world, setWorld] = useState(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [tab, setTab] = useState("expeditions");
    const [tactic, setTactic] = useState("balanced");
    const [confirmOath, setConfirmOath] = useState(null);
    const seq = useRef(0);
    const load = useCallback(async () => {
        const request = ++seq.current;
        try { const { data } = await api.get("/realm"); if (request === seq.current) { setWorld(data); setError(""); } }
        catch (e) { if (request === seq.current) setError(errMessage(e)); }
    }, []);
    useEffect(() => { load(); const timer = setInterval(load, 15000); const counter = seq; return () => { clearInterval(timer); counter.current++; }; }, [load]);
    const run = async (path, body, message) => {
        setBusy(true);
        try { await act(() => api.post(path, body || {}), message); await load(); setConfirmOath(null); }
        finally { setBusy(false); }
    };
    if (!world) return error ? <Panel className="p-6" role="alert">{de(error)}<KButton onClick={load}>{de("Try again")}</KButton></Panel> : <Spinner />;
    const f = world.faction;
    const selectedTactic = world.tactics[tactic] ? tactic : Object.keys(world.tactics)[0];
    const missions = world.missions.filter(m => !m.faction_id || m.faction_id === f?.id);
    return <div className="space-y-6">
        <SectionTitle icon={Swords} kicker={de("Beyond the village")} title={de("Oaths & Expeditions")} sub={de("A peasant's hands can carry a banner, a blade, or both. Choose what your name will mean.")} />
        <Link to="/combat" className="realm-text-link"><Swords size={17}/>{de("Fight together, face animals or take your place in an army battle ")}<ArrowRight size={16}/></Link>
        {error && <p role="alert" className="text-neon-red">{de(error)}</p>}
        <div className="realm-banner realm-banner-small">
            <div className="relative z-10 p-6 sm:p-8 max-w-xl">
                <span className="realm-eyebrow">{de(f ? f.name : "No oath sworn")}</span>
                <h2 className="font-display text-3xl text-white mt-2">{de(f ? f.rank.name : "Your path is still your own.")}</h2>
                <p className="text-sm text-muted-foreground leading-relaxed mt-3">{de(f ? "Rise through deeds and service. Rank requires renown, completed service hours and real days in your faction." : "Join the royal army or the outlaws of Thornwood. You can also remain independent, learn a trade and take village expeditions.")}</p>
                <div className="flex flex-wrap gap-4 mt-5 text-sm">
                    <span className="inline-flex gap-2 items-center text-neon-yellow"><Swords size={16} />{de(" Power ")}{de(world.combat.power)}</span>
                    <span className="inline-flex gap-2 items-center text-neon-green"><Shield size={16} />{de(" Armor ")}{de(world.combat.armor)}</span>
                    <Link to="/inventory" className="inline-flex gap-2 items-center text-neon-cyan underline underline-offset-4"><Backpack size={16} />{de(" Prepare equipment")}</Link>
                </div>
            </div>
        </div>
        {f && <Panel className="p-5">
            <div className="grid grid-cols-3 gap-3 text-sm">
                <div><div className="realm-eyebrow">{de("Renown")}</div><strong className="text-xl text-white">{de(Math.round(f.renown))}</strong></div>
                <div><div className="realm-eyebrow">{de("Service")}</div><strong className="text-xl text-white">{de(f.service_hours.toFixed(1))}{de(" h")}</strong></div>
                <div><div className="realm-eyebrow">{de("Oath held")}</div><strong className="text-xl text-white">{de(f.days ?? 0)}{de(" days")}</strong></div>
            </div>
            {f.next_rank && <div className="border-t border-white/10 mt-4 pt-4 text-sm text-muted-foreground"><span className="text-white">{de("Next: ")}{f.next_rank.name}</span> · {de(f.next_rank.renown)}{de(" renown · ")}{de(f.next_rank.service_hours)}{de(" completed hours · ")}{de(f.next_rank.days)}{de(" real days. All three are required.")}</div>}
        </Panel>}
        <div className="realm-tabs" role="tablist" aria-label={de("Oaths and expeditions")}>
            {[["expeditions", "Expeditions", Swords], ["oaths", "Factions & ranks", Flag], ["reports", "Battle chronicle", ScrollText]].map(([id, name, Icon]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}><Icon size={16} />{de(name)}</button>)}
        </div>
        {tab === "expeditions" && <div className="space-y-5" role="tabpanel">
            <fieldset className="space-y-3"><legend className="realm-eyebrow mb-3">{de("Your approach")}</legend><div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {Object.entries(world.tactics).map(([key, t]) => <label key={key} className={"tactic-card " + (selectedTactic === key ? "selected" : "")}>
                    <input type="radio" name="tactic" value={key} checked={selectedTactic === key} onChange={() => setTactic(key)} className="mr-2 accent-amber-300" />
                    <strong className="font-display text-white">{t.name}</strong>
                    <span className="block text-xs text-muted-foreground mt-2">{de("Damage ×")}{de(t.damage_multiplier)}{de(" · coin ×")}{de(t.reward_multiplier)}</span>
                </label>)}
            </div></fieldset>
            <p className="text-sm text-muted-foreground">{de("Power comes from level, endurance, woodcraft and equipped arms. A result is fixed when you depart; rewards arrive when the timer ends. Cancelling forfeits supplies and rewards, and keeps the cooldown.")}</p>
            {!f && <button onClick={() => setTab("oaths")} className="realm-text-link">{de("Swear an oath to unlock faction orders ")}<ArrowRight size={16} /></button>}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {missions.map(m => { const forecast = m.forecasts[selectedTactic]; return <Panel key={m.id} className="p-5 flex flex-col" data-testid={"expedition-" + m.id}>
                    <div className="flex justify-between items-center gap-3 mb-3"><Pill tone={m.faction_id ? "yellow" : "green"}>{de(m.faction_id ? "Faction orders" : "Village contract")}</Pill><span className="text-xs inline-flex gap-1 items-center text-muted-foreground"><Clock3 size={13} />{de(realDurationLabel(m.duration_minutes, state?.time_scale))}{de(" real")}</span></div>
                    <h3 className="font-display text-xl text-white">{m.name}</h3><p className="text-sm text-muted-foreground mt-2 mb-4 flex-1">{m.description}</p>
                    <div className="grid grid-cols-2 gap-3 text-sm py-4 border-y border-white/10">
                        <div><span className="text-muted-foreground">{de("Victory chance")}</span><strong className="block text-neon-green">{de(Math.round(forecast.chance * 100))}%</strong></div>
                        <div><span className="text-muted-foreground">{de("Victory spoils")}</span><strong className="block text-neon-yellow">{de(money(forecast.gold))} · {de(m.renown)}{de(" renown")}</strong></div>
                        <div><span className="text-muted-foreground">{de("Health lost")}</span><span className="block text-white">{de(forecast.win_damage)}{de(" win / ")}{de(forecast.loss_damage)}{de(" retreat")}</span></div>
                        <div><span className="text-muted-foreground">{de("Departure cost")}</span><span className="block text-white">{de(m.energy_cost)}{de(" energy · ")}{de(m.fatigue_cost)}{de(" fatigue")}</span></div>
                    </div>
                    <p className="text-xs text-muted-foreground mt-3">{de("Victory: ")}{de(m.xp)}{de(" XP. ")}{de(m.min_health)}{de(" health required. Recovery between runs: ")}{de(realDurationLabel(m.cooldown_minutes, state?.time_scale))}{de(" real.")}</p>
                    {m.suspicion > 0 && <p className="text-xs text-neon-red mt-2">{de("Every attempt: +")}{de(m.suspicion)}{de(" suspicion, ")}{de(m.legal_change)}{de(" legal standing.")}</p>}
                    {m.supply_labels.length > 0 && <p className="text-xs text-muted-foreground mt-2">{de("Consumed on departure: ")}{de(m.supply_labels.map(s => s.quantity + " " + s.name + " (own " + s.owned + ")").join(", "))}</p>}
                    <div className="mt-4"><KButton variant="solid" className="w-full" loading={busy} disabled={!!m.reason} onClick={() => run("/realm/expeditions/" + m.id + "/start", { tactic: selectedTactic }, "Your expedition has begun.")}><Swords size={15} />{de(" Depart")}</KButton>
                        {m.reason && <p className="text-xs text-neon-yellow mt-2" role="status">{de(m.reason)}</p>}</div>
                </Panel>; })}
            </div>
            {!missions.length && <Panel className="p-6">{de("No expeditions are currently posted. Check back with the realm's steward.")}</Panel>}
        </div>}
        {tab === "oaths" && <div className="space-y-5" role="tabpanel">
            <p className="text-sm text-muted-foreground">{de("One oath at a time. Leaving resets faction renown and service; you may swear a new oath after ")}{de(world.rejoin_hours)}{de(" real hours. Rank depends on days and deeds, so it cannot be bought.")}</p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{world.factions.map(faction => <Panel key={faction.id} className="p-6 faction-card">
                <Shield className="text-neon-yellow mb-4" size={30} /><div className="realm-eyebrow">{faction.motto}</div><h2 className="font-display text-2xl text-white mt-2">{faction.name}</h2><p className="text-sm text-muted-foreground leading-relaxed mt-3 mb-5">{faction.description}</p>
                <ol className="rank-ladder">{faction.ranks.map((r, i) => <li key={i}><span className="rank-dot">{de(i + 1)}</span><div><strong className="text-white">{r.name}</strong><div className="text-xs text-muted-foreground mt-1">{de(r.days)}{de(" real days · ")}{de(r.renown)}{de(" renown · ")}{de(r.service_hours)}{de(" h of service")}</div></div></li>)}</ol>
                {de(f?.id === faction.id ? <Pill tone="green">{de("Your sworn faction")}</Pill> : <div className="mt-5"><p className="text-xs text-muted-foreground mb-3">{de("Oath cost: ")}{de(money(faction.join_cost))}{de(" · legal standing ≥ ")}{de(faction.min_legal)}</p>
                    {de(confirmOath === faction.id ? <div className="space-y-3"><p className="text-sm text-neon-yellow">{de("Swear your oath to ")}{faction.name}?</p><KButton variant="solid" loading={busy} onClick={() => run("/realm/factions/" + faction.id + "/join", {}, "Oath sworn.")}>{de("Confirm oath")}</KButton> <KButton variant="ghost" onClick={() => setConfirmOath(null)}>{de("Back")}</KButton></div>
                        : <KButton variant="solid" disabled={!!faction.join_reason || busy} onClick={() => setConfirmOath(faction.id)}>{de("Swear an oath")}</KButton>)}
                    {faction.join_reason && <p className="text-xs text-neon-yellow mt-2">{de(faction.join_reason)}</p>}</div>)}
            </Panel>)}</div>
            {f && <Panel className="p-5"><h3 className="font-display text-lg text-white">{de("Lay down your banner")}</h3><p className="text-sm text-muted-foreground my-3">{de("You lose your current rank, renown and service progress. Your personal level, possessions and trade are kept.")}</p>
                {de(confirmOath === "leave" ? <><KButton variant="danger" loading={busy} onClick={() => run("/realm/factions/leave", {}, "Your oath has ended.")}>{de("Confirm leaving faction")}</KButton> <KButton variant="ghost" onClick={() => setConfirmOath(null)}>{de("Stay")}</KButton></> : <KButton variant="ghost" disabled={busy || !!state?.activity || ["hospital", "jail"].includes(player?.status)} onClick={() => setConfirmOath("leave")}>{de("Leave faction")}</KButton>)}</Panel>}
        </div>}
        {tab === "reports" && <Panel className="p-5 space-y-5" role="tabpanel">
            {!world.reports.length && <p className="text-muted-foreground">{de("Your chronicle is unwritten. Complete an expedition to record your first battle.")}</p>}
            {world.reports.map((r, i) => <article key={r.at + i} className="battle-report"><span className={r.won ? "text-neon-green" : "text-neon-red"}><Swords size={20} /></span><div className="flex-1"><div className="flex flex-wrap gap-2 items-center"><h3 className="font-display text-lg text-white">{r.name}</h3><Pill tone={r.won ? "green" : "red"}>{de(r.won ? "Victory" : "Retreat")}</Pill></div><p className="text-sm text-muted-foreground mt-2">{de(r.tactic)} · {de(money(r.gold))} · {de(r.xp)}{de(" XP · ")}{de(r.renown)}{de(" renown")}</p><p className="text-xs text-muted-foreground mt-1 inline-flex items-center gap-1"><Heart size={12} /> {de(r.damage)}{de(" health lost · ")}{de(new Date(r.at).toLocaleString("de-DE"))}</p></div></article>)}
        </Panel>}
    </div>;
}
