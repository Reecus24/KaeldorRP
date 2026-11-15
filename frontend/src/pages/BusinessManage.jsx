import { de } from "@/lib/i18n";
import { worldLabel } from "@/lib/helpers";
import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { api, errMessage } from "@/lib/api";
import { useGame } from "@/context/GameContext";
import { SectionTitle, Spinner, Panel, Pill, StatBar, Money, EmptyState, InfoTip } from "@/components/game/primitives";
import { KButton, KInput } from "@/components/game/controls";
import { money, money2, fmtDuration, realDurationLabel, scheduleLabel, SHIFT_PRESETS } from "@/lib/helpers";
import { toast } from "sonner";
import { BusinessOperations, MaterialsPurchase } from "@/components/game/BusinessOperations";
import { cn } from "@/lib/utils";
import {
    Boxes, ArrowLeft, Users, UserPlus, BookOpen as GraduationCap, ScrollText, LineChart, LayoutGrid,
    TrendingUp, TrendingDown, AlertTriangle, Megaphone, ArrowUpCircle, Smile, Gauge,
    Heart, BadgeDollarSign, Sparkles, X, Clock, ShieldCheck, Hammer, Handshake, Lightbulb,
} from "lucide-react";

const pad2 = (n) => String(n).padStart(2, "0");

const SEV = { success: "text-neon-green", info: "text-neon-cyan/90", warning: "text-neon-yellow", danger: "text-neon-red" };

function ActivePerks({ perks }) {
    const wage = Math.round((perks?.wage_discount || 0) * 100);
    const material = Math.round((perks?.material_discount || 0) * 100);
    const any = wage > 0 || material > 0;
    return (
        <Panel className="p-4 border-neon-green/20" data-testid="active-perks-panel">
            <div className="flex items-center gap-1.5 mb-2">
                <Handshake className="w-4 h-4 text-neon-green" />
                <span className="font-display font-bold text-white">{de("Active Perks")}</span>
                <InfoTip text="Permanent discounts unlocked by networking with a Manager (staff wages) or Wholesaler (materials) in Social ▸ Talk Workshop. They apply to ALL your workshops and are already reflected in the numbers above." testid="perks-info" />
            </div>
            {de(any ? (
                <div className="flex flex-wrap gap-2" data-testid="active-perks-list">
                    {wage > 0 && (
                        <span className="font-mono text-xs px-2 py-1 rounded-sm border text-neon-green border-neon-green/40" data-testid="perk-wage">
                            −{de(wage)}{de("% staff wages")}</span>
                    )}
                    {material > 0 && (
                        <span className="font-mono text-xs px-2 py-1 rounded-sm border text-neon-green border-neon-green/40" data-testid="perk-material">
                            −{de(material)}{de("% material cost")}</span>
                    )}
                </div>
            ) : (
                <div className="text-[11px] text-muted-foreground" data-testid="active-perks-empty">{de("No active perks yet. Meet a Manager or Wholesaler (Social ▸ Meet People), then use Talk Workshop to unlock permanent wage / material discounts.")}</div>
            ))}
        </Panel>
    );
}

function BusinessInsight({ insight, onAction }) {
    const positive = (insight.gain || 0) > 0;
    return (
        <Panel className="p-4 border-neon-cyan/30 bg-neon-cyan/[0.03]" data-testid="business-insight-panel">
            <div className="flex items-start gap-3">
                <div className="shrink-0 mt-0.5 w-9 h-9 rounded-sm bg-neon-cyan/10 border border-neon-cyan/30 flex items-center justify-center">
                    <Lightbulb className="w-[18px] h-[18px] text-neon-cyan" />
                </div>
                <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] uppercase tracking-wider text-neon-cyan/70 font-mono">{de("Best next move")}</span>
                        {positive && (
                            <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-sm border text-neon-green border-neon-green/40" data-testid="insight-gain">
                                ~+¤ {de(insight.gain)}{de("/day")}</span>
                        )}
                    </div>
                    <div className="font-display font-bold text-white mt-0.5" data-testid="insight-title">{de(insight.title)}</div>
                    <p className="text-[12px] text-muted-foreground mt-0.5" data-testid="insight-detail">{insight.detail}</p>
                </div>
                {insight.cta && insight.action !== "healthy" && (
                    <KButton variant="ghost" className="shrink-0 self-center" onClick={onAction} data-testid="insight-cta">
                        {de(insight.cta)}
                    </KButton>
                )}
            </div>
        </Panel>
    );
}


function Tab({ active, onClick, icon: Icon, children, testid }) {
    return (
        <button onClick={onClick} data-testid={testid}
            className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider rounded-sm border transition-colors",
                active ? "border-neon-cyan text-neon-cyan bg-neon-cyan/10" : "border-white/12 text-muted-foreground hover:text-white hover:border-white/25")}>
            {Icon && <Icon className="w-3.5 h-3.5" />}{de(children)}
        </button>
    );
}

function Tile({ label, value, accent = "#fff", sub, info, testid }) {
    return (
        <Panel className="p-3" data-testid={testid}>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground flex items-center gap-1">{de(label)}{info && <InfoTip text={info} testid={testid ? `${testid}-info` : undefined} />}</div>
            <div className="font-display font-bold text-lg" style={{ color: accent }}>{de(value)}</div>
            {sub && <div className="text-[10px] text-muted-foreground">{de(sub)}</div>}
        </Panel>
    );
}

function TraitPills({ traits }) {
    if (!traits || !traits.length) return <span className="text-[10px] text-muted-foreground/50 font-mono">{de("no traits")}</span>;
    return <div className="flex flex-wrap gap-1">{traits.map((t) => <Pill key={t} tone="purple" className="!text-[9px]">{de(worldLabel(t))}</Pill>)}</div>;
}

function WageInput({ value, onChange, testid }) {
    return (
        <input type="number" value={value} onChange={(e) => onChange(e.target.value)} data-testid={testid}
            className="w-20 bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-sm text-white font-mono focus:outline-none focus:border-neon-cyan/50" />
    );
}

// live productivity -> $/h for a player applicant (recomputed as role/wage change)
function calcProj(projection, role, wph) {
    if (!projection || !wph) return null;
    const prod = (projection.by_role && (projection.by_role[role] ?? projection.by_role._default)) || 1.0;
    const uph = projection.units_per_hour || 0;
    const margin = projection.margin_per_unit || 0;
    const rev = uph * prod * margin;
    return { rev_per_hour: rev, wage_per_hour: wph, net_per_hour: rev - wph, productivity: prod, units_per_hour: uph, margin_per_unit: margin };
}

function ProjLine({ proj, label = "Projected output", testid }) {
    if (!proj) return null;
    const rev = proj.rev_per_hour, wage = proj.wage_per_hour, net = proj.net_per_hour;
    const uph = proj.units_per_hour, margin = proj.margin_per_unit, prod = proj.productivity;
    return (
        <div className="text-[11px] mt-1" data-testid={testid}>
            <span className="text-muted-foreground">{de(label)}:</span>{de(" ")}
            <span className="text-neon-green">≈ +¤ {de(Math.round(rev))}{de("/h")}</span>
            <span className="text-muted-foreground"> − </span>
            <span className="text-neon-red">¤ {de(Math.round(wage))}{de("/h")}</span>
            <span className="text-muted-foreground">{de(" = net ")}</span>
            <span className={net >= 0 ? "text-neon-green font-bold" : "text-neon-red font-bold"}>{de(net >= 0 ? "+¤ " : "-¤ ")}{de(Math.abs(Math.round(net)))}{de("/h")}</span>
            {uph != null && margin != null && (
                <span className="text-muted-foreground/60">{de(" · makes ≈")}{de((uph * (prod || 1)).toFixed(1))}{de(" units/h × ¤ ")}{de(margin)}{de(" margin")}</span>
            )}
        </div>
    );
}

function PlayerHiring({ bizId, hiringOpen, onReloadDetail, roles = [] }) {
    const [apps, setApps] = useState(null);
    const [emps, setEmps] = useState([]);
    const [wages, setWages] = useState({});
    const [roleSel, setRoleSel] = useState({});
    const [schedSel, setSchedSel] = useState({});
    const [trainSel, setTrainSel] = useState({});
    const [schedChangeSel, setSchedChangeSel] = useState({});
    const [trainOpts, setTrainOpts] = useState([]);
    const [busy, setBusy] = useState(null);
    const load = useCallback(async () => {
        const [a, e] = await Promise.all([
            api.get(`/businesses/${bizId}/player-applications`),
            api.get(`/businesses/${bizId}/player-employees`),
        ]);
        setApps(a.data); setEmps(e.data);
    }, [bizId]);
    useEffect(() => { load(); }, [load]);
    useEffect(() => { api.get("/training-options").then(({ data }) => setTrainOpts(data)).catch(() => {}); }, []);

    const roleLabel = (r) => worldLabel(r || "").replace(/\b\w/g, (c) => c.toUpperCase());
    const setW = (k, v) => setWages((w) => ({ ...w, [k]: v }));
    const toggle = async () => {
        setBusy("toggle");
        try { const { data } = await api.post(`/businesses/${bizId}/toggle-hiring`); toast.success(de(data.hiring_open ? "Hiring is now OPEN" : "Hiring closed")); await onReloadDetail(); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const offer = async (a) => {
        const w = parseFloat(wages[a.id] ?? a.recommended_wage);
        const role = roleSel[a.id] ?? a.role;
        const schedule = schedSel[a.id] ?? a.schedule?.preset ?? "early";
        setBusy(a.id);
        try { await api.post(`/businesses/${bizId}/player-applications/${a.id}/offer`, { wage_per_hour: w, role, schedule }); toast.success(de(`Offer sent to ${a.applicant_name}`)); await load(); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const reject = async (a) => { setBusy(a.id + "r"); try { await api.post(`/businesses/${bizId}/player-applications/${a.id}/reject`); await load(); } catch (e) { toast.error(de(errMessage(e))); } setBusy(null); };
    const raise = async (emp) => {
        const w = parseFloat(wages["e" + emp.id] ?? Math.round((emp.wage_per_hour + 2) * 100) / 100);
        setBusy(emp.id);
        try { await api.post(`/businesses/${bizId}/player-employees/${emp.id}/raise`, { wage_per_hour: w }); toast.success(de("Raise given")); await load(); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const fire = async (emp) => { setBusy(emp.id + "f"); try { await api.post(`/businesses/${bizId}/player-employees/${emp.id}/fire`); toast.success(de(`${emp.employee_name} let go`)); await load(); } catch (e) { toast.error(de(errMessage(e))); } setBusy(null); };
    const offerTraining = async (emp) => {
        const opt = trainSel[emp.id] ?? (trainOpts[0] && trainOpts[0].id);
        if (!opt) return;
        setBusy(emp.id + "t");
        try { await api.post(`/businesses/${bizId}/player-employees/${emp.id}/offer-training`, { option_id: opt }); toast.success(de("Training offered")); await Promise.all([load(), onReloadDetail()]); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const proposeSchedule = async (emp) => {
        const preset = schedChangeSel[emp.id] ?? "early";
        setBusy(emp.id + "s");
        try { await api.post(`/businesses/${bizId}/player-employees/${emp.id}/propose-schedule`, { schedule: preset }); toast.success(de("Schedule change proposed")); await load(); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };

    if (!apps) return <Spinner />;
    const pending = apps.filter((a) => a.status === "pending");
    const offered = apps.filter((a) => a.status === "offered");
    const roleOptions = (a) => Array.from(new Set([...roles, a.role].filter(Boolean)));

    const AppCard = (a) => (
        <Panel key={a.id} className="p-3" data-testid={`player-app-${a.id}`}>
            <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display font-bold text-white text-sm">{de(a.applicant_name)}</span>
                <Pill tone="cyan">{de("Lv ")}{de(a.stats?.level)}</Pill>
                <Pill tone="green">{de("Rep ")}{de(a.stats?.reputation)}</Pill>
                {a.stats?.role_fit && <Pill tone={a.stats.role_fit >= 1.05 ? "green" : a.stats.role_fit >= 0.85 ? "cyan" : "yellow"}>{de(a.stats.fit_label || "fit")}</Pill>}
                {a.stats?.criminal_warning && <Pill tone="red">{de("⚠ Record")}</Pill>}
                {a.status === "offered" && <Pill tone="yellow">{de("Offered ¤ ")}{de(a.wage_offer)}{de("/h")}</Pill>}
            </div>
            <div className="text-[11px] text-muted-foreground mt-1">{de("Applied for: ")}<span className="capitalize text-white">{de(roleLabel(a.role))}</span> · {de(a.stats?.education_count)}{de(" course(s) · ")}{de((a.stats?.top_skills || []).map((s) => `${s.skill} ${s.level}`).join(", "))}</div>
            {a.stats?.role_matches_staffing === false && <div className="text-[11px] text-neon-yellow mt-1">{de("⚠ This role isn't part of your staffing plan — counts less toward coverage.")}</div>}
            {a.message && <div className="text-[11px] text-foreground/80 mt-1 italic">"{de(a.message)}"</div>}
            <div className="text-[11px] text-neon-green mt-1">{de("Recommended: ¤ ")}{de(a.recommended_wage)}{de("/h")}</div>
            <ProjLine proj={calcProj(a.projection, roleSel[a.id] ?? a.role, parseFloat(wages[a.id] ?? a.recommended_wage))} testid={`app-proj-${a.id}`} />
            <div className="flex items-center gap-2 mt-2 flex-wrap">
                <select value={roleSel[a.id] ?? a.role} onChange={(e) => setRoleSel((s) => ({ ...s, [a.id]: e.target.value }))} data-testid={`offer-role-${a.id}`}
                    className="bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-xs text-white capitalize focus:outline-none focus:border-neon-cyan/50">
                    {roleOptions(a).map((r) => <option key={r} value={r} className="bg-[#0d0d12]">{de(roleLabel(r))}</option>)}
                </select>
                <select value={schedSel[a.id] ?? a.schedule?.preset ?? "early"} onChange={(e) => setSchedSel((s) => ({ ...s, [a.id]: e.target.value }))} data-testid={`offer-schedule-${a.id}`}
                    className="bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-xs text-white focus:outline-none focus:border-neon-cyan/50">
                    {Object.entries(SHIFT_PRESETS).map(([k, v]) => <option key={k} value={k} className="bg-[#0d0d12]">{de(v.label)} {de(pad2(v.start))}:00–{de(pad2(v.end))}:00</option>)}
                </select>
                <span className="text-[11px] text-muted-foreground">{de("¤ /h")}</span>
                <WageInput value={wages[a.id] ?? a.recommended_wage} onChange={(v) => setW(a.id, v)} testid={`offer-wage-${a.id}`} />
                <KButton variant="green" loading={busy === a.id} onClick={() => offer(a)} data-testid={`offer-send-${a.id}`}>{de(a.status === "offered" ? "Update Offer" : "Send Offer")}</KButton>
                <KButton variant="ghost" loading={busy === a.id + "r"} onClick={() => reject(a)} data-testid={`offer-reject-${a.id}`}>{de("Reject")}</KButton>
            </div>
        </Panel>
    );

    return (
        <div className="space-y-4">
            <Panel className="p-4 flex items-center justify-between" data-testid="hiring-status">
                <div>
                    <div className="font-display font-bold text-white">{de("Player Hiring")}</div>
                    <div className="text-[11px] text-muted-foreground">{de(hiringOpen ? "Listed on the public Player Job Market." : "Not currently accepting player applications.")}</div>
                </div>
                <KButton variant={hiringOpen ? "ghost" : "green"} loading={busy === "toggle"} onClick={toggle} data-testid="hiring-toggle">
                    {de(hiringOpen ? "Close Hiring" : "Open Hiring")}
                </KButton>
            </Panel>

            <div>
                <div className="font-display font-bold text-white mb-2">{de("Applications (")}{de(pending.length)})</div>
                {de(pending.length === 0 ? (
                    <EmptyState icon={UserPlus} title={de("No new applications")} sub={de(hiringOpen ? "Players can find you on the Job Market." : "Open hiring to receive applications.")} />
                ) : (
                    <div className="space-y-2">{pending.map(AppCard)}</div>
                ))}
            </div>

            {offered.length > 0 && (
                <div>
                    <div className="font-display font-bold text-white mb-2">{de("Pending Offers (")}{de(offered.length)})</div>
                    <div className="space-y-2">{offered.map(AppCard)}</div>
                </div>
            )}

            <div>
                <div className="font-display font-bold text-white mb-2">{de("Player Employees (")}{de(emps.length)})</div>
                {de(emps.length === 0 ? (
                    <div className="text-sm text-muted-foreground">{de("No player employees yet.")}</div>
                ) : (
                    <div className="space-y-2">
                        {emps.map((e) => (
                            <Panel key={e.id} className="p-3" data-testid={`player-emp-${e.id}`}>
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                    <div className="min-w-0">
                                        <span className="font-display font-bold text-white text-sm">{de(e.employee_name)}</span>
                                        <span className="text-[11px] text-muted-foreground ml-2 capitalize">{de(roleLabel(e.role))} · ¤ {de(e.wage_per_hour)}{de("/h")}</span>
                                        {de(e.on_shift
                                            ? <Pill tone="green" className="ml-2" data-testid={`emp-onshift-${e.id}`}>{de("Working now")}</Pill>
                                            : <Pill tone="yellow" className="ml-2" data-testid={`emp-offshift-${e.id}`}>{de("Off shift")}</Pill>)}
                                        {e.raise_due && <Pill tone="yellow" className="ml-2" data-testid={`emp-raise-due-${e.id}`}>{de("Raise due")}</Pill>}
                                        <div className="text-[11px] text-neon-purple flex items-center gap-1 mt-0.5"><Clock className="w-3 h-3" /> {de(scheduleLabel(e.schedule))}</div>
                                        <div className="text-[11px] text-muted-foreground">{de("Perf ")}{de(Math.round(e.performance))}{de(" · Reliab ")}{de(Math.round(e.reliability))} · {de(Math.round(e.total_hours_worked || 0))}{de("h worked · earned ¤ ")}{de(Math.round(e.total_wages_earned))}{de(" · value added ¤ ")}{de(Math.round(e.total_value_added || 0))}</div>
                                        {e.today && e.today.hours > 0 && (
                                            <div className="text-[11px] mt-0.5" data-testid={`emp-net-${e.id}`}>{de("Today (")}{de(e.today.hours)}{de("h): ")}<span className="text-neon-green">+¤ {de(Math.round(e.today.revenue))}{de(" revenue")}</span> − <span className="text-neon-red">¤ {de(Math.round(e.today.wage))}{de(" wages")}</span>{de(" = net ")}<span className={e.today.net >= 0 ? "text-neon-green" : "text-neon-red"}>{de(e.today.net >= 0 ? "+¤ " : "-¤ ")}{de(Math.abs(Math.round(e.today.net)))}</span>
                                            </div>
                                        )}
                                        <ProjLine proj={e.projection} label={de("Est. if working now")} testid={`emp-proj-${e.id}`} />
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[11px] text-muted-foreground">{de("¤ /h")}</span>
                                        <WageInput value={wages["e" + e.id] ?? Math.round((e.wage_per_hour + 2) * 100) / 100} onChange={(v) => setW("e" + e.id, v)} testid={`raise-wage-${e.id}`} />
                                        <KButton variant="primary" loading={busy === e.id} onClick={() => raise(e)} data-testid={`raise-send-${e.id}`}>{de("Raise")}</KButton>
                                        <KButton variant="danger" loading={busy === e.id + "f"} onClick={() => fire(e)} data-testid={`fire-emp-${e.id}`}>{de("Fire")}</KButton>
                                    </div>
                                </div>
                                <div className="mt-2 pt-2 border-t border-white/5 grid sm:grid-cols-2 gap-2">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                        {de(e.training_offer ? (
                                            <span className="text-[11px] text-neon-yellow" data-testid={`emp-training-pending-${e.id}`}><GraduationCap className="w-3 h-3 inline mr-1" />{de("Training offered: ")}{de(e.training_offer.label)}{de(" — awaiting response")}</span>
                                        ) : (
                                            <>
                                                <select value={trainSel[e.id] ?? (trainOpts[0] && trainOpts[0].id) ?? ""} onChange={(ev) => setTrainSel((s) => ({ ...s, [e.id]: ev.target.value }))} data-testid={`train-select-${e.id}`}
                                                    className="bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-[11px] text-white focus:outline-none focus:border-neon-cyan/50">
                                                    {trainOpts.map((o) => <option key={o.id} value={o.id} className="bg-[#0d0d12]">{de(o.label)} (¤ {de(o.cost)}, +{de(o.skill_gain)})</option>)}
                                                </select>
                                                <KButton variant="ghost" className="!py-1 !px-2 !text-[11px]" loading={busy === e.id + "t"} onClick={() => offerTraining(e)} data-testid={`offer-training-${e.id}`}><GraduationCap className="w-3 h-3" />{de(" Offer Training")}</KButton>
                                            </>
                                        ))}
                                    </div>
                                    <div className="flex items-center gap-1.5 flex-wrap sm:justify-end">
                                        {de(e.pending_schedule ? (
                                            <span className="text-[11px] text-neon-yellow" data-testid={`emp-sched-pending-${e.id}`}><Clock className="w-3 h-3 inline mr-1" />{de("Proposed: ")}{de(e.pending_schedule.label)}{de(" — awaiting response")}</span>
                                        ) : (
                                            <>
                                                <select value={schedChangeSel[e.id] ?? e.schedule?.preset ?? "early"} onChange={(ev) => setSchedChangeSel((s) => ({ ...s, [e.id]: ev.target.value }))} data-testid={`sched-change-select-${e.id}`}
                                                    className="bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-[11px] text-white focus:outline-none focus:border-neon-cyan/50">
                                                    {Object.entries(SHIFT_PRESETS).map(([k, v]) => <option key={k} value={k} className="bg-[#0d0d12]">{de(v.label)} {de(pad2(v.start))}:00–{de(pad2(v.end))}:00</option>)}
                                                </select>
                                                <KButton variant="ghost" className="!py-1 !px-2 !text-[11px]" loading={busy === e.id + "s"} onClick={() => proposeSchedule(e)} data-testid={`propose-schedule-${e.id}`}><Clock className="w-3 h-3" />{de(" Propose Schedule")}</KButton>
                                            </>
                                        ))}
                                    </div>
                                </div>
                            </Panel>
                        ))}
                    </div>
                ))}
            </div>
        </div>
    );
}

function BizActivityBanner({ activity }) {
    const start = new Date(activity.started_at).getTime();
    const end = new Date(activity.ends_at).getTime();
    const pct = Math.max(0, Math.min(100, ((Date.now() - start) / Math.max(1, end - start)) * 100));
    const dayNow = Math.min(activity.duration_days, Math.max(1, Math.ceil(activity.duration_days * pct / 100)));
    const upgrade = activity.type === "upgrade";
    const Icon = upgrade ? Hammer : Megaphone;
    return (
        <Panel className={cn("p-4 border", upgrade ? "border-neon-yellow/40 bg-neon-yellow/5" : "border-neon-cyan/40 bg-neon-cyan/5")} data-testid="business-activity-banner">
            <div className="flex items-center justify-between mb-2">
                <span className="font-display font-bold text-white flex items-center gap-2">
                    <Icon className={cn("w-4 h-4", upgrade ? "text-neon-yellow" : "text-neon-cyan")} />
                    {de(upgrade ? "Upgrading Workshop" : "Heralds Campaign")}
                </span>
                <span className="font-mono text-xs text-neon-cyan" data-testid="activity-remaining">
                    {de(upgrade ? `Upgrading... Day ${dayNow}/${activity.duration_days} (-50% income)` : `Heralds Campaign... Day ${dayNow}/${activity.duration_days}`)}
                </span>
            </div>
            <div className="h-2 bg-white/8 rounded-full overflow-hidden">
                <div className={cn("h-full transition-all", upgrade ? "bg-neon-yellow" : "bg-neon-cyan")} style={{ width: `${pct}%` }} />
            </div>
            <p className="text-[11px] text-muted-foreground mt-2">
                {de(upgrade
                    ? "Construction disrupts trade — income is reduced 50% until it's done. On completion: +1 level and a new staff slot."
                    : "Your campaign is rolling out. The +25% demand and +10% price boost apply the moment it completes.")}
            </p>
        </Panel>
    );
}

function parseHM(s) {
    if (!s) return 0;
    const [h, m] = String(s).split(":").map(Number);
    return h + (m || 0) / 60;
}
const KIND_COLOR = { npc: "#D1B579", player: "#B6A0CC" };

function ScheduleTab({ id, m, reload }) {
    const opening = m.opening_hours || { open: "08:00", close: "20:00" };
    const openH = parseHM(opening.open);
    const closeH = opening.close === "24:00" ? 24 : parseHM(opening.close);
    const roster = m.roster || [];
    const [busy, setBusy] = useState(null);
    const [openSel, setOpenSel] = useState(opening.open);
    const [closeSel, setCloseSel] = useState(opening.close);

    const hourOpts = Array.from({ length: 25 }, (_, i) => `${pad2(i)}:00`);
    const covered = m.covered_hours ?? 0;
    const openHours = m.open_hours ?? (closeH - openH);
    const fullyCovered = covered >= openHours - 0.01;

    const saveOpening = async () => {
        setBusy("opening");
        try {
            await api.patch(`/businesses/${id}/opening-hours`, { open: openSel, close: closeSel });
            toast.success(de("Opening hours updated"));
            await reload();
        } catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const saveShift = async (empId, start, end) => {
        setBusy(empId);
        try {
            await api.patch(`/businesses/${id}/employees/${empId}/shift`, { start, end });
            toast.success(de("Shift updated"));
            await reload();
        } catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };

    // dropdown options limited to the opening window
    const shiftOpts = hourOpts.filter((h) => parseHM(h === "24:00" ? "24:00" : h) >= openH - 0.01 && parseHM(h) <= closeH + 0.01);

    return (
        <div className="space-y-4" data-testid="schedule-tab">
            <Panel className="p-5">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                    <div className="font-display font-bold text-white flex items-center gap-1.5">
                        <Clock className="w-4 h-4 text-neon-cyan" />{de(" Opening Hours")}<InfoTip text="The workshop only produces & sells while it's open. Staff shifts must fall within these hours. Set them here." testid="opening-info" />
                    </div>
                    <Pill tone={m.is_open_now ? "green" : "red"} data-testid="open-now-pill">{de(m.is_open_now ? "Open now" : "Closed now")}</Pill>
                </div>
                <div className="flex items-end gap-2 flex-wrap">
                    <label className="text-[10px] text-muted-foreground flex flex-col gap-1">{de("Opens")}<select value={openSel} onChange={(e) => setOpenSel(e.target.value)} data-testid="opening-open-select"
                            className="bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-sm text-white font-mono focus:outline-none focus:border-neon-cyan/50">
                            {hourOpts.slice(0, 24).map((h) => <option key={h} value={h} className="bg-[#0d0d12]">{de(h)}</option>)}
                        </select>
                    </label>
                    <label className="text-[10px] text-muted-foreground flex flex-col gap-1">{de("Closes")}<select value={closeSel} onChange={(e) => setCloseSel(e.target.value)} data-testid="opening-close-select"
                            className="bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-sm text-white font-mono focus:outline-none focus:border-neon-cyan/50">
                            {hourOpts.slice(1).map((h) => <option key={h} value={h} className="bg-[#0d0d12]">{de(h)}</option>)}
                        </select>
                    </label>
                    <KButton variant="primary" loading={busy === "opening"} onClick={saveOpening} data-testid="save-opening-hours">{de("Save Hours")}</KButton>
                    <span className="text-[11px] text-muted-foreground ml-1">{de("Open ")}{de(openHours)}{de("h/day")}</span>
                </div>
            </Panel>

            <Panel className="p-5">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                    <div className="font-display font-bold text-white">{de("Staff Schedule")}</div>
                    <div className="text-[11px] font-mono flex items-center gap-3">
                        <span className={fullyCovered ? "text-neon-green" : "text-neon-yellow"} data-testid="coverage-indicator">{de("Coverage: ")}{de(covered)}/{de(openHours)}{de("h ")}{de(fullyCovered ? "✓" : `— ${Math.round((openHours - covered) * 10) / 10}h uncovered!`)}
                        </span>
                        <span className="text-muted-foreground" data-testid="concurrent-slots">{de("Max ")}{de(m.concurrent_slots ?? 1)}{de(" on shift at once")}</span>
                        <span className="text-neon-red" data-testid="daily-wages">{de("Daily Wages: ")}{de(money(m.daily_wage_total || 0))}</span>
                    </div>
                </div>

                {/* 24h timeline */}
                <div className="mb-4">
                    <div className="relative h-9 rounded-sm bg-white/5 border border-white/10 overflow-hidden" data-testid="schedule-timeline">
                        <div className="absolute inset-y-0 bg-neon-cyan/10 border-x border-neon-cyan/30"
                            style={{ left: `${(openH / 24) * 100}%`, width: `${((closeH - openH) / 24) * 100}%` }} />
                        {roster.map((w, i) => {
                            if (!w.shift_start) return null;
                            const s = parseHM(w.shift_start), e = w.shift_end === "24:00" ? 24 : parseHM(w.shift_end);
                            return (
                                <div key={w.id} className="absolute rounded-sm text-[9px] font-mono text-black flex items-center justify-center px-1 overflow-hidden"
                                    title={de(`${w.name}: ${w.shift_start}-${w.shift_end}`)}
                                    style={{ left: `${(s / 24) * 100}%`, width: `${((e - s) / 24) * 100}%`, top: `${4 + (i % 2) * 15}px`, height: "13px", background: KIND_COLOR[w.kind] || "#D1B579", opacity: 0.85 }}>
                                    {de(w.name.split(" ")[0])}
                                </div>
                            );
                        })}
                    </div>
                    <div className="flex justify-between text-[9px] text-muted-foreground font-mono mt-1 px-0.5">
                        {[0, 6, 12, 18, 24].map((h) => <span key={h}>{de(pad2(h % 24))}:00</span>)}
                    </div>
                </div>

                {/* per-worker shift editor */}
                <div className="space-y-2">
                    {roster.length === 0 && <div className="text-sm text-muted-foreground">{de("No staff scheduled. Hire employees in the Applicants tab.")}</div>}
                    {roster.map((w) => (
                        <div key={w.id} className="flex items-center justify-between gap-2 flex-wrap border-b border-white/5 pb-2 last:border-0" data-testid={`shift-row-${w.id}`}>
                            <div className="flex items-center gap-2 min-w-[160px]">
                                <span className="w-2 h-2 rounded-full" style={{ background: KIND_COLOR[w.kind] }} />
                                <span className="text-white text-sm">{w.name}</span>
                                <Pill tone={w.kind === "npc" ? "cyan" : "purple"} className="capitalize !text-[9px]">{de(worldLabel(w.role || ""))}</Pill>
                                {w.on_shift && <Pill tone="green" className="!text-[9px]">{de("On shift")}</Pill>}
                                {!w.scheduled && <Pill tone="red" className="!text-[9px]" data-testid={`unscheduled-${w.id}`}>{de("Unscheduled · ¤ 0")}</Pill>}
                            </div>
                            {de(w.kind === "npc" ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                    <select value={w.shift_start || opening.open} onChange={(e) => saveShift(w.id, e.target.value, w.shift_end || opening.close)} disabled={busy === w.id} data-testid={`shift-start-${w.id}`}
                                        className="bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-xs text-white font-mono focus:outline-none focus:border-neon-cyan/50">
                                        {shiftOpts.slice(0, -1).map((h) => <option key={h} value={h} className="bg-[#0d0d12]">{de(h)}</option>)}
                                    </select>
                                    <span className="text-muted-foreground text-xs">–</span>
                                    <select value={w.shift_end || opening.close} onChange={(e) => saveShift(w.id, w.shift_start || opening.open, e.target.value)} disabled={busy === w.id} data-testid={`shift-end-${w.id}`}
                                        className="bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-xs text-white font-mono focus:outline-none focus:border-neon-cyan/50">
                                        {shiftOpts.slice(1).map((h) => <option key={h} value={h} className="bg-[#0d0d12]">{de(h)}</option>)}
                                    </select>
                                    <span className="text-[11px] text-neon-green font-mono ml-1">¤ {de(w.hourly_wage)}{de("/hr · ")}{de(w.shift_hours)}{de("h")}</span>
                                </div>
                            ) : (
                                <div className="text-[11px] font-mono text-muted-foreground">
                                    {de(w.scheduled ? `${w.shift_start}–${w.shift_end}` : "no shift")} · ¤ {de(w.hourly_wage)}{de("/hr ")}<span className="text-neon-purple/70">{de("(player — adjust via Player Hiring)")}</span>
                                </div>
                            ))}
                        </div>
                    ))}
                </div>
            </Panel>
        </div>
    );
}

export default function BusinessManage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { act, tick, player } = useGame();
    const [detail, setDetail] = useState(null);
    const [employees, setEmployees] = useState([]);
    const [applicants, setApplicants] = useState([]);
    const [playerEmps, setPlayerEmps] = useState([]);
    const [trainOpts, setTrainOpts] = useState([]);
    const [events, setEvents] = useState([]);
    const [tab, setTab] = useState("overview");
    const [busy, setBusy] = useState(null);
    const [inject, setInject] = useState("");
    const [trainEmp, setTrainEmp] = useState(null);
    const [confirmSell, setConfirmSell] = useState(false);
    const [renaming, setRenaming] = useState(false);
    const [nameInput, setNameInput] = useState("");
    const [targetInput, setTargetInput] = useState("");

    const loadAll = useCallback(async () => {
        try {
            const [d, e, a, ev, pe] = await Promise.all([
                api.get(`/businesses/${id}`),
                api.get(`/businesses/${id}/employees`),
                api.get(`/businesses/${id}/applicants`),
                api.get(`/businesses/${id}/events`),
                api.get(`/businesses/${id}/player-employees`).catch(() => ({ data: [] })),
            ]);
            setDetail(d.data);
            setEmployees(e.data.employees);
            setApplicants(a.data);
            setEvents(ev.data);
            setPlayerEmps(pe.data);
        } catch (err) {
            if (err?.response?.status === 404 || err?.response?.status === 403) navigate("/businesses");
        }
    }, [id, navigate]);

    useEffect(() => {
        loadAll();
        api.get("/training-options").then(({ data }) => setTrainOpts(data)).catch(() => {});
    }, [loadAll]);

    useEffect(() => {
        const t = setInterval(loadAll, 8000);
        return () => clearInterval(t);
    }, [loadAll]);

    const run = async (fn, msg, key) => {
        setBusy(key);
        await act(fn, msg);
        await loadAll();
        setBusy(null);
    };
    const sellBiz = async () => {
        setBusy("sell");
        const r = await act(() => api.post(`/businesses/${id}/sell`), null);
        if (r?.ok) toast.success(de(`Sold for ¤ ${(r.res.data.value ?? 0).toLocaleString("de-DE")}`));
        setConfirmSell(false);
        await loadAll();
        setBusy(null);
    };
    const doRename = async () => {
        const name = nameInput.trim();
        if (name.length < 2) return;
        setBusy("rename");
        const r = await act(() => api.post(`/businesses/${id}/rename`, { name }), "Workshop renamed");
        if (r?.ok) { setRenaming(false); await loadAll(); }
        setBusy(null);
    };
    const toggleAutoRestock = async (val) => {
        await act(() => api.post(`/businesses/${id}/restock-settings`, { auto_restock: val }), val ? "Auto-restock ON" : "Auto-restock OFF");
        await loadAll();
    };

    const doTrain = async (emp, opt) => {
        setBusy("train");
        const r = await act(() => api.post(`/businesses/employees/${emp.id}/train`, { option_id: opt.id }), `${emp.name} started ${opt.label}`);
        await loadAll();
        setBusy(null);
        if (r.ok) setTrainEmp(null);
    };

    if (!detail) return <Spinner />;
    const b = detail.business;
    const m = detail.metrics;
    const costs = detail.costs || {};
    // headline net derived from the same whole-dollar components shown in the P&L box, so it always adds up on screen
    const net = Math.round(m.rev_day || 0) - Math.round(m.material_day || 0) - Math.round(m.wage_per_day || 0);
    const RETAIL_IDS = ["kiosk", "clothing_store", "pet_shop", "online_shop"];
    const capacityLabel = RETAIL_IDS.includes(b.type_id) ? "Barter Capacity / day" : "Production / day";

    return (
        <div className="space-y-6">
            <Link to="/businesses" className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-neon-cyan font-mono" data-testid="back-to-businesses">
                <ArrowLeft className="w-3.5 h-3.5" />{de(" All workshops")}</Link>
            <SectionTitle icon={Boxes} kicker={de(`${b.category} · Level ${b.level}/${b.max_level}${b.bankrupt ? " · BANKRUPT" : ""}`)} title={de(b.name)}
                right={<Pill tone={net >= 0 ? "green" : "red"} className="text-sm py-1">{de(net >= 0 ? "+" : "")}{de(money(net))}{de("/day")}</Pill>} />

            {b.activity && <BizActivityBanner activity={b.activity} />}

            <div className="flex flex-wrap gap-2">
                <Tab active={tab === "overview"} onClick={() => setTab("overview")} icon={LayoutGrid} testid="tab-overview">{de("Overview")}</Tab>
                <Tab active={tab === "finances"} onClick={() => setTab("finances")} icon={LineChart} testid="tab-finances">{de("Finances")}</Tab>
                <Tab active={tab === "employees"} onClick={() => setTab("employees")} icon={Users} testid="tab-employees">{de("Employees (")}{de(m.employee_count)})</Tab>
                <Tab active={tab === "schedule"} onClick={() => setTab("schedule")} icon={Clock} testid="tab-schedule">{de("Schedule")}</Tab>
                <Tab active={tab === "applicants"} onClick={() => setTab("applicants")} icon={UserPlus} testid="tab-applicants">{de("Applicants (")}{de(m.applicant_count)})</Tab>
                <Tab active={tab === "hiring"} onClick={() => setTab("hiring")} icon={Users} testid="tab-hiring">{de("Player Hiring")}</Tab>
                <Tab active={tab === "training"} onClick={() => setTab("training")} icon={GraduationCap} testid="tab-training">{de("Training")}</Tab>
                <Tab active={tab === "events"} onClick={() => setTab("events")} icon={ScrollText} testid="tab-events">{de("Events")}</Tab>
            </div>

            {/* OVERVIEW */}
            {tab === "overview" && (
                <div className="space-y-4">
                    <BusinessOperations business={b} operations={detail.operations} onReload={loadAll} onTab={setTab} />
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        <Tile label={de("Net / day")} value={money(net)} accent={net >= 0 ? "#8EB89B" : "#DE8274"} sub={de("rev − materials − wages")} />
                        <Tile label={de("Revenue / day")} value={money(m.rev_day)} accent="#D1B579" sub={de(`${Math.round(m.sold_day)} sold × ${money2(m.effective_price ?? m.product?.price ?? 0)}`)} />
                        <Tile label={de("Materials / day")} value={money(m.material_day)} accent="#D9B66B" sub={de(`${money2(m.material_cost_per_unit)}/unit`)} />
                        <Tile label={de("Wages / day")} value={money(m.wage_per_day)} accent="#D49D72" />
                        <Tile label={de(capacityLabel)} value={`${Math.round(m.capacity_day ?? 0)}/day`} accent="#B6A0CC" info="How many units your staff can make/sell per day at current staffing and satisfaction. Hire more staff or upgrade to raise it." sub={de(`vs ${Math.round(m.demand_day)}/day demand`)} />
                        <Tile label={de("Products in stock")} value={Math.round(m.products_in_stock)} accent="#B6A0CC" />
                        <Tile label={de("Workshop cash")} value={money(b.cash)} accent="#8EB89B" />
                        <Tile label={de("Staff slots")} value={`${m.staff_count ?? 0}/${m.max_staff_slots ?? 0}`} accent="#D1B579" sub={de("upgrade for +1 slot")} />
                        <Tile label={de("Workshop debt")} value={money(b.debt)} accent={b.debt > 0 ? "#DE8274" : "#9CA3AF"} />
                        <Tile label={de("Reputation")} value={`${Math.round(b.reputation)}%`} accent="#8EB89B" testid="reputation" info="Reputation acts as a multiplier for market demand. Higher reputation attracts more customers." sub={de(`Demand ×${(m.reputation_demand_mult ?? 1).toFixed(2)}`)} />
                        <Tile label={de("Satisfaction")} value={`${m.satisfaction}%`} accent="#D1B579" testid="satisfaction" info="Staff satisfaction determines work efficiency. Unhappy workers produce or sell at a slower pace." sub={de(`Output ×${(m.satisfaction_production_mult ?? 1).toFixed(2)}`)} />
                    </div>

                    <ActivePerks perks={player?.social_perks} />

                    {detail.insight && <BusinessInsight insight={detail.insight} onAction={() => {
                        const a = detail.insight.action;
                        if (a === "staff" || a === "trim") setTab("schedule");
                        else if (a === "morale") setTab("employees");
                        else if (a === "marketing" || a === "restock" || a === "healthy") {
                            document.getElementById("biz-actions-anchor")?.scrollIntoView({ behavior: "smooth" });
                        }
                    }} />}

                    {/* SUPPLY CHAIN — transparent P&L */}
                    <Panel className="p-5" data-testid="supply-chain-panel">
                        <div className="flex items-center gap-1.5 mb-3">
                            <span className="font-display font-bold text-white">{de("Supply Chain — how this workshop makes money")}</span>
                            <InfoTip text="Your workshop buys ingredients, your workers turn them into the product, and the product is sold to meet daily demand. Profit = sales − materials − wages. No rent, no hidden fees." testid="supply-info" />
                        </div>
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            <div>
                                <div className="text-[11px] uppercase tracking-wider text-neon-cyan/70 mb-2">{de("Recipe")}</div>
                                <div className="text-sm text-white mb-1">{de("Sells: ")}<span className="font-bold">{de(m.product?.name)}</span> @ <span className="text-neon-green">{de(money2(m.effective_price ?? m.product?.price ?? 0))}</span>{de("/unit")}{de(m.marketing_level > 0 ? <span className="text-neon-cyan">{de(" (incl. +")}{de(m.marketing_price_pct)}{de("% word of mouth)")}</span> : null)}</div>
                                <div className="space-y-1 font-mono text-[12px]">
                                    {(m.recipe || []).map((r) => (
                                        <div key={r.id} className="flex justify-between text-muted-foreground" data-testid={`recipe-${r.id}`}>
                                            <span>{de(r.qty)}× {r.name}</span><span className="text-neon-yellow">{de(money2(r.cost))}</span>
                                        </div>
                                    ))}
                                    <div className="flex justify-between border-t border-white/10 pt-1 mt-1 text-white">
                                        <span>{de("Materials / unit")}</span><span className="text-neon-yellow">{de(money2(m.material_cost_per_unit))}</span>
                                    </div>
                                    <div className="flex justify-between text-white">
                                        <span>{de("Margin / unit")}</span><span className="text-neon-green font-bold">{de(money2(m.margin_per_unit))}</span>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <div className="text-[11px] uppercase tracking-wider text-neon-cyan/70 mb-2">{de("Daily profit & loss")}</div>
                                <div className="space-y-1 font-mono text-[12px] border border-white/10 rounded-sm p-3" data-testid="pnl-breakdown">
                                    <div className="flex justify-between"><span className="text-muted-foreground">{de("Sold ")}{de(Math.round(m.sold_day))} × {de(money2(m.effective_price ?? m.product?.price ?? 0))}</span><span className="text-neon-green">+{de(money(m.rev_day))}</span></div>
                                    <div className="flex justify-between"><span className="text-muted-foreground">{de("− Materials (")}{de(Math.round(m.sold_day))}{de(" units)")}</span><span className="text-neon-yellow">−{de(money(m.material_day))}</span></div>
                                    <div className="flex justify-between"><span className="text-muted-foreground">{de("− Wages (all workers)")}</span><span className="text-neon-red">−{de(money(m.wage_per_day))}</span></div>
                                    <div className="flex justify-between border-t border-white/10 pt-1 mt-1"><span className="text-white font-bold">{de("Net / day")}</span><span className={net >= 0 ? "text-neon-green font-bold" : "text-neon-red font-bold"} data-testid="pnl-net">{de(net >= 0 ? "+" : "")}{de(money(net))}</span></div>
                                </div>
                                <div className="text-[11px] text-muted-foreground mt-2" data-testid="pnl-footer">
                                    {de((m.capacity_day ?? 0) < (m.demand_day ?? 0)
                                        ? `${Math.round(m.sold_day)} / ${Math.round(m.demand_day)} units sold today. Hire more staff to reach full market potential.`
                                        : `${Math.round(m.sold_day)} / ${Math.round(m.demand_day)} units sold today — you're meeting demand. Invest in Heralds to grow the market.`)}
                                </div>
                            </div>
                        </div>

                        {/* Materials stock + restock */}
                        <div className="mt-4 pt-4 border-t border-white/10">
                            <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                                <span className="text-[11px] uppercase tracking-wider text-neon-cyan/70">{de("Inventory & restock")}</span>
                                <label className="flex items-center gap-1.5 text-[11px] text-muted-foreground cursor-pointer" title={de("Automatically buy ingredients from the workshop's cash to keep production running.")}>
                                    <input type="checkbox" checked={!!m.auto_restock} onChange={(e) => toggleAutoRestock(e.target.checked)} className="accent-neon-cyan" data-testid="auto-restock-toggle" />{de(" Auto-restock")}</label>
                            </div>
                            <div className="flex flex-wrap gap-2 mb-3">
                                {(m.materials || []).map((mat) => (
                                    <Pill key={mat.id} tone={mat.stock > 0 ? "cyan" : "red"} data-testid={`stock-${mat.id}`}>{mat.name}: {de(Math.round(mat.stock))}</Pill>
                                ))}
                                <Pill tone="purple" data-testid="stock-products">{de("Finished: ")}{de(Math.round(m.products_in_stock))}</Pill>
                            </div>
                            <div className="flex items-end gap-2 flex-wrap">
                                <label className="text-[10px] text-muted-foreground flex flex-col gap-1">{de("Commodity target (units)")}<input type="number" min="0" value={targetInput} placeholder={de(String(Math.round(m.restock_target || 0)))} onChange={(e) => setTargetInput(e.target.value)} data-testid="restock-target-input"
                                        className="w-28 bg-white/5 border border-white/12 rounded-sm px-2 py-1 text-xs text-white font-mono" /></label>
                                <MaterialsPurchase business={b} target={targetInput} onReload={loadAll} />
                            </div>
                        </div>
                    </Panel>

                    {/* STAFFING */}
                    <Panel className="p-5">
                        <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
                            <div className="font-display font-bold text-white flex items-center gap-1.5">{de("Staffing")}<InfoTip text="Workers (NPC and player employees alike) produce the goods during their scheduled shifts. Only workers on shift right now count toward 'active'. Same wage & productivity math for everyone." testid="staffing-info" />
                            </div>
                            <div className="text-[11px] font-mono text-muted-foreground" data-testid="active-staff-count">{de("Staff: ")}{de(m.staff_count ?? 0)}/{de(m.max_hire_slots ?? 0)}{de(" hired · ")}{de(Math.round((m.active_coverage ?? 0) * 100))}{de("% covered")}</div>
                        </div>
                        <div className="space-y-2 mt-2">
                            {m.staffing.length === 0 && <div className="text-sm text-muted-foreground">{de("No specific staffing needed.")}</div>}
                            {m.staffing.map((s) => {
                                const activeOk = (s.active_working ?? 0) >= s.recommended;
                                return (
                                    <div key={s.role} className="flex items-center justify-between gap-3 border-b border-white/5 pb-2 last:border-0" data-testid={`staffing-${s.role}`}>
                                        <div className="min-w-0">
                                            <span className="capitalize text-white text-sm">{de(worldLabel(s.role))}</span>
                                            <div className="text-[11px] font-mono">
                                                <span className="text-muted-foreground">{de("Assigned ")}{de(s.assigned)}/{de(s.recommended)} · </span>
                                                <span className={activeOk ? "text-neon-green" : "text-neon-yellow"} data-testid={`staffing-active-${s.role}`}>{de("Working now ")}{de(s.active_working)}/{de(s.recommended)}</span>
                                            </div>
                                            <div className="text-[10px] text-muted-foreground">{de(s.status)}{de(s.overstaffed ? ` · overstaffed (${s.active_raw} on shift, only ${s.recommended} produce — extra wages wasted)` : "")}</div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </Panel>

                    <Panel className="p-4" data-testid="biz-actions" id="biz-actions-anchor">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div className="border border-white/10 rounded-sm p-3 flex flex-col">
                                <div className="font-display font-bold text-white text-sm mb-0.5">{de("Take a payout")}</div>
                                <p className="text-[11px] text-muted-foreground mb-3 flex-1">{de("Withdraw cash above your operating reserve. Wages, materials and outstanding debt stay covered by the reserve estimate.")}</p>
                                <KButton variant="green" disabled={!detail.operations?.safe_to_collect || !!busy} loading={busy === "collect"} onClick={() => run(() => api.post(`/businesses/${id}/collect`), "Profit collected", "collect")} data-testid="ov-collect">{de("Collect ")}{de(money(detail.operations?.safe_to_collect || 0))}</KButton>
                            </div>
                            <div className="border border-white/10 rounded-sm p-3 flex flex-col">
                                <div className="font-display font-bold text-white text-sm mb-0.5 flex items-center gap-1.5">{de("Heralds · Lvl ")}{de(costs.marketing_level)}
                                    <InfoTip text="Heralds builds your brand: +25% customer demand AND a +12% price premium per level. The price premium raises revenue immediately — even when you're already selling out." testid="marketing-info" /></div>
                                <p className="text-[11px] text-muted-foreground mb-3 flex-1">{de("Each level: +")}{de(costs.marketing_demand_boost_pct)}{de("% demand, +")}{de(costs.marketing_price_boost_pct)}{de("% price, +")}{de(costs.marketing_reputation_gain)}{de(" reputation. Takes ~")}{de(costs.marketing_duration_days)}{de(" in-game days to roll out.")}</p>
                                <KButton variant="primary" disabled={costs.activity_in_progress} loading={busy === "marketing"} onClick={() => run(() => api.post(`/businesses/${id}/marketing`), "Heralds campaign launched", "marketing")} data-testid="ov-marketing"><Megaphone className="w-3.5 h-3.5" /> {de(costs.activity?.type === "marketing" ? "Campaign running…" : costs.activity_in_progress ? "Busy…" : `Run Heralds · ${money(costs.marketing_cost)} · ${costs.marketing_duration_days}d`)}</KButton>
                            </div>
                            <div className="border border-white/10 rounded-sm p-3 flex flex-col">
                                <div className="font-display font-bold text-white text-sm mb-0.5 flex items-center gap-1.5">{de("Upgrade — +1 Staff Slot")}<InfoTip text="Each upgrade adds one staff slot so you can hire another worker, and raises production capacity & demand by 60% of base per level plus +4 reputation. Construction takes ~7 in-game days and cuts income 50% until done." testid="upgrade-info" /></div>
                                <p className="text-[11px] text-muted-foreground mb-3 flex-1">{de(costs.can_upgrade ? `Level ${costs.upgrade_from_level} → ${costs.upgrade_to_level}: +1 staff slot, +60% of base capacity & demand. Takes ~${costs.upgrade_duration_days} in-game days (income −50% during build).` : "This workshop is already at its maximum level.")}</p>
                                <KButton variant="primary" disabled={!costs.can_upgrade || costs.activity_in_progress} loading={busy === "upgrade"} onClick={() => run(() => api.post(`/businesses/${id}/upgrade`), "Upgrade started", "upgrade")} data-testid="ov-upgrade"><ArrowUpCircle className="w-3.5 h-3.5" /> {de(costs.activity?.type === "upgrade" ? "Upgrading…" : !costs.can_upgrade ? "Max level" : costs.activity_in_progress ? "Busy…" : `Upgrade · ${money(costs.upgrade_cost)} · ${costs.upgrade_duration_days}d`)}</KButton>
                            </div>
                        </div>
                        <div className="mt-3 pt-3 border-t border-white/10 flex flex-wrap items-center gap-2">
                            <span className="text-[10px] uppercase tracking-wider text-muted-foreground mr-1">{de("More")}</span>
                            <KButton variant="ghost" className="!py-1 !px-2.5 !text-[11px]" onClick={() => { setNameInput(b.name); setRenaming(true); }} data-testid="ov-rename">{de("Rename")}</KButton>
                            <KButton variant="ghost" className="!py-1 !px-2.5 !text-[11px] text-neon-red/80 hover:text-neon-red" onClick={() => setConfirmSell(true)} data-testid="ov-sell">{de("Sell · ~")}{de(money(costs.sell_value))}</KButton>
                        </div>
                    </Panel>
                    {b.debt > 0 && (
                        <Panel className="p-4 flex gap-2 items-end">
                            <KInput label={de("Inject cash / pay workshop debt")} type="number" value={inject} onChange={(e) => setInject(e.target.value)} className="flex-1" testid="inject-input" />
                            <KButton variant="green" loading={busy === "inject"} onClick={() => run(() => api.post(`/businesses/${id}/inject`, { amount: Number(inject) }), "Coin injected", "inject")} data-testid="inject-button">{de("Inject")}</KButton>
                        </Panel>
                    )}
                </div>
            )}

            {/* FINANCES */}
            {tab === "finances" && (
                <div className="space-y-4">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <Tile label={de("Revenue / day")} value={money(m.rev_day)} accent="#8EB89B" />
                        <Tile label={de("Materials / day")} value={money(m.material_day)} accent="#D9B66B" />
                        <Tile label={de("Wages / day")} value={money(m.wage_per_day)} accent="#D49D72" />
                        <Tile label={de("Net / day")} value={money(net)} accent={net >= 0 ? "#8EB89B" : "#DE8274"} />
                    </div>
                    <Panel className="p-5">
                        <div className="font-display font-bold text-white mb-1">{de("Profit / Loss History")}</div>
                        <p className="text-[11px] text-muted-foreground mb-3">{de("Each entry is a real settlement window: units sold × price − materials − wages. Rates shown are the per-day run-rate at that moment.")}</p>
                        {de((!b.history || b.history.length === 0) ? (
                            <div className="text-sm text-muted-foreground">{de("No history yet. Check back as time passes.")}</div>
                        ) : (
                            <div className="space-y-1 font-mono text-xs max-h-72 overflow-y-auto" data-testid="finance-history">
                                {b.history.slice().reverse().map((h, i) => (
                                    <div key={i} className="flex items-center justify-between gap-3 border-b border-white/5 py-1.5">
                                        <span className="text-muted-foreground shrink-0">{de(new Date(h.ts).toLocaleString("de-DE"))}</span>
                                        <span className="flex gap-2 items-center flex-wrap justify-end">
                                            {h.sold != null && <span className="text-foreground/60">{de(Math.round(h.sold))}{de(" sold")}</span>}
                                            <span className="text-neon-green">{de("rev ")}{de(money(h.rev || 0))}{de("/d")}</span>
                                            <span className="text-neon-yellow">{de("mat ")}{de(money(h.material || 0))}{de("/d")}</span>
                                            <span className="text-neon-red">{de("wage ")}{de(money(h.wages || 0))}{de("/d")}</span>
                                            <span className={(h.net || 0) >= 0 ? "text-neon-green" : "text-neon-red"}>{de("net ")}{de(money(h.net))}{de("/d")}</span>
                                            {h.amount != null && <span className="text-muted-foreground">({de(h.amount >= 0 ? "+" : "")}{de(money(h.amount))})</span>}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        ))}
                    </Panel>
                </div>
            )}

            {/* EMPLOYEES */}
            {tab === "employees" && (
                <div className="space-y-4">
                    <div>
                        <div className="font-display font-bold text-white mb-2">{de("NPC Employees (")}{de(employees.length)})</div>
                        <div className="space-y-3">
                    {de(employees.length === 0 ? (
                        <EmptyState icon={Users} title={de("No NPC staff yet")} sub={de("Hire from the Applicants tab. Understaffed workshops earn far less.")} />
                    ) : employees.map((e) => {
                        const inTraining = e.training && new Date(e.training.ends_at).getTime() > Date.now();
                        const trainLeft = inTraining ? (new Date(e.training.ends_at).getTime() - Date.now()) / 1000 : 0;
                        return (
                            <Panel key={e.id} className={cn("p-4", e.status === "sick" && "border-neon-red/30", e.wants_raise && "border-neon-yellow/40")} data-testid={`employee-${e.id}`}>
                                <div className="flex items-start justify-between gap-3 flex-wrap">
                                    <div className="flex-1 min-w-[200px]">
                                        <div className="flex items-center gap-2">
                                            <span className="font-display font-bold text-white">{e.name}</span>
                                            <Pill tone="cyan" className="capitalize">{de(worldLabel(e.role))}</Pill>
                                            {e.status === "sick" && <Pill tone="red">{de("Sick")}</Pill>}
                                            {e.wants_raise && <Pill tone="yellow">{de("Wants Raise")}</Pill>}
                                            {inTraining && <Pill tone="purple">{de("Training ")}{de(fmtDuration(trainLeft))}</Pill>}
                                        </div>
                                        <div className="text-[11px] text-muted-foreground font-mono mt-1">{de("Age ")}{de(e.age)}{de(" · Skill ")}{de(e.skill)}{de("/10 · Loyalty ")}{de(Math.round(e.loyalty))} · <span className="text-neon-green">¤ {de(e.hourly_wage ?? Math.round((e.daily_wage || 0) / 8 * 100) / 100)}{de("/hr")}</span></div>
                                        <div className="text-[11px] text-neon-cyan flex items-center gap-1 mt-0.5"><Clock className="w-3 h-3" /> {de(e.shift_start || "08:00")}–{de(e.shift_end || "16:00")} · {de(e.shift_hours ?? 0)}{de("h/day")}</div>
                                        <ProjLine proj={e.projection} label={de("Est. contribution")} testid={`npc-proj-${e.id}`} />
                                        <div className="grid grid-cols-2 gap-x-4 gap-y-1 mt-2 max-w-xs">
                                            <StatBar label={de("Morale")} value={e.morale} color="#B6A0CC" />
                                            <StatBar label={de("Energy")} value={e.energy} color="#D1B579" />
                                        </div>
                                        <div className="mt-2"><TraitPills traits={e.traits} /></div>
                                    </div>
                                    <div className="flex flex-col gap-2 w-32">
                                        <KButton variant={e.wants_raise ? "yellow" : "ghost"} className={e.wants_raise ? "border border-neon-yellow text-neon-yellow hover:bg-neon-yellow hover:text-black" : ""} loading={busy === "raise" + e.id} onClick={() => run(() => api.post(`/businesses/employees/${e.id}/raise`), "Raise given", "raise" + e.id)} data-testid={`raise-${e.id}`}><BadgeDollarSign className="w-3.5 h-3.5" />{de(" Raise")}</KButton>
                                        <KButton variant="primary" disabled={inTraining} onClick={() => setTrainEmp(e)} data-testid={`train-${e.id}`}><GraduationCap className="w-3.5 h-3.5" />{de(" Train")}</KButton>
                                        <KButton variant="danger" loading={busy === "fire" + e.id} onClick={() => run(() => api.post(`/businesses/employees/${e.id}/fire`), `${e.name} fired`, "fire" + e.id)} data-testid={`fire-${e.id}`}>{de("Fire")}</KButton>
                                    </div>
                                </div>
                            </Panel>
                        );
                    }))}
                        </div>
                    </div>
                    {playerEmps.length > 0 && (
                        <div>
                            <div className="font-display font-bold text-white mb-2 flex items-center gap-2 flex-wrap">{de("Player Employees (")}{de(playerEmps.length)})
                                <span className="text-[11px] text-muted-foreground font-normal">{de("— real players · manage in Player Hiring tab")}</span></div>
                            <div className="space-y-2">
                                {playerEmps.map((e) => (
                                    <Panel key={e.id} className="p-3 border-neon-purple/20" data-testid={`emp-list-player-${e.id}`}>
                                        <div className="flex items-center justify-between flex-wrap gap-2">
                                            <div>
                                                <span className="font-display font-bold text-white text-sm">{de(e.employee_name)}</span>
                                                <Pill tone="purple" className="ml-2 capitalize">{de(worldLabel(e.role || ""))}</Pill>
                                                {de(e.on_shift
                                                    ? <Pill tone="green" className="ml-2">{de("Working now")}</Pill>
                                                    : <Pill tone="yellow" className="ml-2">{de("Off shift")}</Pill>)}
                                                <span className="text-[11px] text-muted-foreground ml-2">¤ {de(e.wage_per_hour)}{de("/h · ")}{de(Math.round(e.total_hours_worked || 0))}{de("h worked")}</span>
                                                <div className="text-[11px] text-neon-purple flex items-center gap-1 mt-0.5"><Clock className="w-3 h-3" /> {de(scheduleLabel(e.schedule))}</div>
                                            </div>
                                            <div className="text-[11px] text-muted-foreground">{de("Perf ")}{de(Math.round(e.performance))}{de(" · Reliab ")}{de(Math.round(e.reliability))}{de(e.today && e.today.hours > 0 ? ` · today net ${e.today.net >= 0 ? "+¤ " : "-¤ "}${Math.abs(Math.round(e.today.net))}` : "")}</div>
                                        </div>
                                    </Panel>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
            {tab === "schedule" && <ScheduleTab id={id} m={m} reload={loadAll} />}

            {tab === "applicants" && (
                <div className="space-y-3">
                    <KButton variant="green" loading={busy === "recruit"} onClick={() => run(() => api.post(`/businesses/${id}/recruit`), "Premium candidate recruited", "recruit")} data-testid="recruit-button">
                        <Sparkles className="w-3.5 h-3.5" />{de(" Pay to Recruit a Strong Candidate")}</KButton>
                    {de(applicants.length === 0 ? (
                        <EmptyState icon={UserPlus} title={de("No applicants right now")} sub={de("New applicants arrive over real time. Recruit to get one instantly.")} />
                    ) : applicants.map((a) => (
                        <Panel key={a.id} className="p-4" data-testid={`applicant-${a.id}`}>
                            <div className="flex items-start justify-between gap-3 flex-wrap">
                                <div className="flex-1 min-w-[200px]">
                                    <div className="flex items-center gap-2">
                                        <span className="font-display font-bold text-white">{a.name}</span>
                                        <Pill tone="cyan" className="capitalize">{de(worldLabel(a.role))}</Pill>
                                    </div>
                                    <div className="text-[11px] text-muted-foreground font-mono mt-1">{de("Age ")}{de(a.age)}{de(" · Skill ")}{de(a.skill)}{de("/10 · Reliability ")}{de(a.reliability)}{de(" · Wants ")}<span className="text-neon-yellow">¤ {de(a.wage_per_hour ?? Math.round((a.daily_wage || 0) / 8 * 100) / 100)}{de("/hr")}</span></div>
                                    <div className="mt-2"><TraitPills traits={a.traits} /></div>
                                </div>
                                <div className="flex flex-col gap-2 w-28">
                                    <KButton variant="green" loading={busy === "hire" + a.id} onClick={() => run(() => api.post(`/businesses/${id}/applicants/${a.id}/hire`), `Hired ${a.name}`, "hire" + a.id)} data-testid={`hire-${a.id}`}>{de("Hire")}</KButton>
                                    <KButton variant="ghost" loading={busy === "rej" + a.id} onClick={() => run(() => api.post(`/businesses/${id}/applicants/${a.id}/reject`), "Rejected", "rej" + a.id)} data-testid={`reject-${a.id}`}>{de("Reject")}</KButton>
                                </div>
                            </div>
                        </Panel>
                    )))}
                </div>
            )}

            {/* TRAINING */}
            {tab === "training" && (
                <div className="space-y-4">
                    <Panel className="p-5">
                        <div className="font-display font-bold text-white mb-3">{de("In Training")}</div>
                        {de(employees.filter((e) => e.training && new Date(e.training.ends_at).getTime() > Date.now()).length === 0 ? (
                            <div className="text-sm text-muted-foreground">{de("Nobody is training. Assign training from the Employees tab.")}</div>
                        ) : employees.filter((e) => e.training && new Date(e.training.ends_at).getTime() > Date.now()).map((e) => (
                            <div key={e.id} className="flex items-center justify-between border-b border-white/5 py-2 text-sm">
                                <span className="text-white">{e.name} — {de(e.training.label)}</span>
                                <span className="font-mono text-neon-purple">{de(fmtDuration((new Date(e.training.ends_at).getTime() - Date.now()) / 1000))}</span>
                            </div>
                        )))}
                    </Panel>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {trainOpts.map((o) => (
                            <Panel key={o.id} className="p-4">
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-display font-bold text-white text-sm">{de(o.label)}</span>
                                    <span className="font-mono text-neon-red">¤ {de(o.cost)}</span>
                                </div>
                                <p className="text-[11px] text-muted-foreground mb-2">{o.desc}</p>
                                <div className="flex flex-wrap gap-1">
                                    <Pill tone="green">+{de(o.skill_gain)}{de(" skill")}</Pill>
                                    <Pill tone="purple">+{de(o.morale_gain)}{de(" morale")}</Pill>
                                    <Pill tone="cyan">+{de(o.loyalty_gain)}{de(" loyalty")}</Pill>
                                    <Pill tone="yellow">{de(Math.round(o.fail_chance * 100))}{de("% fail")}</Pill>
                                </div>
                            </Panel>
                        ))}
                    </div>
                </div>
            )}

            {/* PLAYER HIRING */}
            {tab === "hiring" && <PlayerHiring bizId={id} hiringOpen={b.hiring_open} onReloadDetail={loadAll} roles={(m.staffing || []).map((s) => s.role)} />}

            {/* EVENTS */}
            {tab === "events" && (
                <Panel className="p-0 overflow-hidden bg-[#101A16]">
                    {de(events.length === 0 ? (
                        <div className="px-4 py-8 text-center text-muted-foreground text-sm font-mono">{de("No events for this workshop yet.")}</div>
                    ) : events.map((e, i) => (
                        <div key={e.id || i} className="px-4 py-2.5 font-mono text-xs border-b border-white/5" data-testid={`biz-event-${i}`}>
                            <span className="text-muted-foreground/50">{de(new Date(e.ts).toLocaleString("de-DE"))} </span>
                            <span className={SEV[e.severity] || "text-foreground"}>{de(e.message)}</span>
                        </div>
                    )))}
                </Panel>
            )}

            {/* SELL CONFIRM MODAL */}
            {confirmSell && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-testid="sell-confirm-modal">
                    <div className="absolute inset-0 bg-black/75" onClick={() => setConfirmSell(false)} />
                    <Panel className="relative w-full max-w-md p-5">
                        <div className="flex items-center justify-between mb-3">
                            <span className="font-display font-bold text-white flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-neon-yellow" />{de(" Sell ")}{b.name}?</span>
                            <button onClick={() => setConfirmSell(false)}><X className="w-5 h-5 text-muted-foreground" /></button>
                        </div>
                        <p className="text-[13px] text-muted-foreground mb-3">{de("This permanently sells the workshop. All employees are let go and this can't be undone.")}</p>
                        <div className="space-y-1.5 font-mono text-sm border border-white/10 rounded-sm p-3 mb-4">
                            <div className="flex justify-between"><span className="text-muted-foreground">{de("Asset value (level ")}{de(b.level)}{de(", rep ")}{de(Math.round(b.reputation))})</span><span className="text-white">{de(money(Math.max(0, Math.round(b.purchase_price * 0.5 * b.level * (0.6 + 0.4 * b.reputation / 100)))))}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">{de("+ Uncollected cash")}</span><span className="text-neon-green">{de(money(b.cash))}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">{de("− Outstanding debt")}</span><span className="text-neon-red">{de(money(b.debt))}</span></div>
                            <div className="flex justify-between border-t border-white/10 pt-1.5 mt-1.5"><span className="text-white font-bold">{de("You receive")}</span><span className="text-neon-green font-bold" data-testid="sell-final-amount">{de(money(costs.sell_value))}</span></div>
                        </div>
                        <div className="flex gap-2">
                            <KButton variant="danger" className="flex-1" loading={busy === "sell"} onClick={sellBiz} data-testid="sell-confirm-button">{de("Confirm Sale · ")}{de(money(costs.sell_value))}</KButton>
                            <KButton variant="ghost" onClick={() => setConfirmSell(false)} data-testid="sell-cancel-button">{de("Cancel")}</KButton>
                        </div>
                    </Panel>
                </div>
            )}

            {/* RENAME MODAL */}
            {renaming && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-testid="rename-modal">
                    <div className="absolute inset-0 bg-black/75" onClick={() => setRenaming(false)} />
                    <Panel className="relative w-full max-w-md p-5">
                        <div className="flex items-center justify-between mb-3">
                            <span className="font-display font-bold text-white">{de("Rename workshop")}</span>
                            <button onClick={() => setRenaming(false)}><X className="w-5 h-5 text-muted-foreground" /></button>
                        </div>
                        <KInput label={de("New name (2–40 characters)")} value={nameInput} onChange={(e) => setNameInput(e.target.value)} testid="rename-input" />
                        <div className="flex gap-2 mt-4">
                            <KButton variant="primary" className="flex-1" loading={busy === "rename"} disabled={nameInput.trim().length < 2} onClick={doRename} data-testid="rename-confirm-button">{de("Save name")}</KButton>
                            <KButton variant="ghost" onClick={() => setRenaming(false)}>{de("Cancel")}</KButton>
                        </div>
                    </Panel>
                </div>
            )}

            {/* TRAIN MODAL */}
            {trainEmp && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-testid="train-modal">
                    <div className="absolute inset-0 bg-black/75" onClick={() => setTrainEmp(null)} />
                    <Panel className="relative w-full max-w-md p-5">
                        <div className="flex items-center justify-between mb-3">
                            <span className="font-display font-bold text-white">{de("Train ")}{trainEmp.name}</span>
                            <button onClick={() => setTrainEmp(null)}><X className="w-5 h-5 text-muted-foreground" /></button>
                        </div>
                        <div className="space-y-2">
                            {trainOpts.map((o) => (
                                <button key={o.id} onClick={() => doTrain(trainEmp, o)} disabled={busy === "train"}
                                    className="w-full text-left p-3 border border-white/12 rounded-sm hover:border-neon-cyan/50 transition-colors disabled:opacity-50" data-testid={`train-opt-${o.id}`}>
                                    <div className="flex items-center justify-between">
                                        <span className="font-display font-bold text-white text-sm">{de(o.label)}</span>
                                        <span className="font-mono text-neon-red text-xs">¤ {de(o.cost)} · {de(realDurationLabel(o.duration_minutes, 1))}</span>
                                    </div>
                                    <div className="text-[11px] text-muted-foreground">{o.desc}</div>
                                </button>
                            ))}
                        </div>
                    </Panel>
                </div>
            )}
        </div>
    );
}
