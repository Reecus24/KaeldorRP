import { de } from "@/lib/i18n";
import { worldLabel } from "@/lib/helpers";
import { useEffect, useState, useCallback } from "react";
import { toast } from "sonner";
import { api, errMessage } from "@/lib/api";
import { useGame } from "@/context/GameContext";
import { SectionTitle, Spinner, Panel, Pill, EmptyState } from "@/components/game/primitives";
import { KButton } from "@/components/game/controls";
import { scheduleLabel } from "@/lib/helpers";
import { cn } from "@/lib/utils";
import { Store, Hammer as Briefcase, Send, Clock, X, CheckCircle2, XCircle, LogOut, Castle as Building2, Star, BookOpen as GraduationCap } from "lucide-react";

function ApplyModal({ biz, onClose, onApplied }) {
    const roles = biz.roles || [];
    const [role, setRole] = useState(roles[0]?.role || "");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const submit = async () => {
        setBusy(true);
        try {
            await api.post(`/jobs/market/${biz.business_id}/apply`, { role, message });
            toast.success(de(`Applied to ${biz.name}`));
            onApplied();
        } catch (e) { toast.error(de(errMessage(e))); }
        setBusy(false);
    };
    const sel = roles.find((r) => r.role === role);
    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" data-testid="market-apply-modal">
            <div className="absolute inset-0 bg-black/75" onClick={onClose} />
            <Panel className="relative w-full max-w-md p-5 space-y-3">
                <div className="flex items-center justify-between">
                    <span className="font-display font-bold text-white">{de("Apply to ")}{biz.name}</span>
                    <button onClick={onClose}><X className="w-5 h-5 text-muted-foreground" /></button>
                </div>
                <div>
                    <div className="text-[11px] uppercase tracking-wider text-muted-foreground mb-1">{de("Role you're applying for")}</div>
                    <select value={role} onChange={(e) => setRole(e.target.value)} data-testid="apply-role"
                        className="w-full bg-white/5 border border-white/12 rounded-sm px-3 py-2 text-sm text-white focus:outline-none focus:border-neon-cyan/50">
                        {roles.map((r) => <option key={r.role} value={r.role} className="bg-[#0d0d12]">{de(r.label)} · {de(r.recommended)}{de(" needed")}</option>)}
                    </select>
                    {sel?.desc && <p className="text-[11px] text-muted-foreground mt-1">{sel.desc}</p>}
                </div>
                <p className="text-[11px] text-neon-cyan/80">{de("The owner sets your hourly wage based on your skills and role fit. From ¤ ")}{de(biz.base_hourly_wage)}{de("/h.")}</p>
                <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} placeholder={de("Why should they hire you?")} data-testid="apply-message"
                    className="w-full bg-white/5 border border-white/12 rounded-sm px-3 py-2 text-sm text-white placeholder:text-muted-foreground/50 focus:outline-none focus:border-neon-cyan/50 resize-none" />
                <KButton variant="primary" className="w-full" loading={busy} disabled={!role} onClick={submit} data-testid="apply-submit"><Send className="w-3.5 h-3.5" />{de(" Submit Application")}</KButton>
            </Panel>
        </div>
    );
}

function MarketTab() {
    const [list, setList] = useState(null);
    const [applyTo, setApplyTo] = useState(null);
    const load = useCallback(() => api.get("/jobs/market").then(({ data }) => setList(data)).catch(() => setList([])), []);
    useEffect(() => { load(); }, [load]);
    if (!list) return <Spinner />;
    if (list.length === 0) return <EmptyState icon={Store} title={de("No openings right now")} sub={de("No player-owned workshops are hiring. Check back later, or open your own and hire!")} />;
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {list.map((b) => (
                <Panel key={b.business_id} className="p-4 flex flex-col" data-testid={`market-biz-${b.business_id}`}>
                    <div className="flex items-start justify-between mb-1">
                        <span className="font-display font-bold text-white">{b.name}</span>
                        <Pill tone="cyan"><Star className="w-3 h-3 mr-0.5" />{de(b.reputation)}</Pill>
                    </div>
                    <div className="text-[11px] text-muted-foreground mb-2">{de(b.type)}{de(" · owned by ")}<span className="text-neon-purple">{de(b.owner_name)}</span></div>
                    <div className="text-xs text-muted-foreground mb-1">{de("From ")}<span className="text-neon-green font-mono">¤ {de(b.base_hourly_wage)}{de("/h")}</span></div>
                    {(b.roles || []).length > 0 && (
                        <div className="text-[11px] text-muted-foreground mb-3">{de("Hiring: ")}{de((b.roles || []).map((r) => r.label).join(", "))}</div>
                    )}
                    <div className="mt-auto">
                        {de(b.my_status === "employed" ? <Pill tone="green" className="w-full justify-center py-1.5">{de("You work here")}</Pill>
                            : b.my_status === "offered" ? <Pill tone="green" className="w-full justify-center py-1.5">{de("Offer received — see My Jobs")}</Pill>
                            : b.my_status === "pending" ? <Pill tone="yellow" className="w-full justify-center py-1.5">{de("Application pending")}</Pill>
                            : <KButton variant="primary" className="w-full" onClick={() => setApplyTo(b)} data-testid={`apply-biz-${b.business_id}`}><Briefcase className="w-3.5 h-3.5" />{de(" Apply")}</KButton>)}
                    </div>
                </Panel>
            ))}
            {applyTo && <ApplyModal biz={applyTo} onClose={() => setApplyTo(null)} onApplied={() => { setApplyTo(null); load(); }} />}
        </div>
    );
}

function MyJobsTab() {
    const { refresh } = useGame();
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(null);
    const load = useCallback(() => api.get("/jobs/employment").then(({ data }) => setData(data)).catch(() => setData({ employments: [], applications: [] })), []);
    useEffect(() => { load(); }, [load]);

    const clockOut = async (emp) => {
        setBusy(emp.id);
        try { await api.post(`/jobs/employment/${emp.id}/clock-out`); toast.success(de("You clocked out early")); await Promise.all([load(), refresh()]); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const respondTraining = async (emp, action) => {
        setBusy(emp.id + "t");
        try { await api.post(`/jobs/employment/${emp.id}/training/${action}`); toast.success(de(action === "accept" ? "Training completed!" : "Training declined")); await Promise.all([load(), refresh()]); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const respondSchedule = async (emp, action) => {
        setBusy(emp.id + "sc");
        try { await api.post(`/jobs/employment/${emp.id}/schedule/${action}`); toast.success(de(action === "accept" ? "New schedule accepted" : "Schedule change declined")); await Promise.all([load(), refresh()]); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const quit = async (emp) => {
        setBusy(emp.id + "q");
        try { await api.post(`/jobs/employment/${emp.id}/quit`); toast.success(de("You quit the job")); await Promise.all([load(), refresh()]); } catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const withdraw = async (app) => {
        setBusy(app.id + "w");
        try { await api.post(`/jobs/employment/applications/${app.id}/withdraw`); toast.success(de("Application withdrawn")); await load(); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };
    const respond = async (app, action) => {
        setBusy(app.id);
        try { await api.post(`/jobs/employment/applications/${app.id}/${action}`); toast.success(de(action === "accept" ? "Job accepted!" : "Offer declined")); await Promise.all([load(), refresh()]); }
        catch (e) { toast.error(de(errMessage(e))); }
        setBusy(null);
    };

    if (!data) return <Spinner />;
    const offers = data.applications.filter((a) => a.status === "offered");
    const pending = data.applications.filter((a) => a.status === "pending");

    return (
        <div className="space-y-5">
            {offers.length > 0 && (
                <Panel className="p-4 border-neon-green/30" data-testid="job-offers">
                    <div className="font-display font-bold text-white mb-3">{de("Job Offers")}</div>
                    <div className="space-y-2">
                        {offers.map((a) => (
                            <div key={a.id} className="flex items-center justify-between gap-3 p-2.5 border border-white/10 rounded-sm" data-testid={`offer-${a.id}`}>
                                <div><span className="font-display font-bold text-white text-sm">{a.business_name}</span>
                                    <div className="text-[11px] text-neon-green">{de(worldLabel(a.role || ""))} · ¤ {de(a.wage_offer)}{de("/h")}</div>
                                    <div className="text-[10px] text-neon-purple flex items-center gap-1 mt-0.5"><Clock className="w-3 h-3" /> {de(scheduleLabel(a.schedule))}</div>
                                </div>
                                <div className="flex gap-2">
                                    <KButton variant="green" loading={busy === a.id} onClick={() => respond(a, "accept")} data-testid={`offer-accept-${a.id}`}><CheckCircle2 className="w-3.5 h-3.5" />{de(" Accept")}</KButton>
                                    <KButton variant="ghost" onClick={() => respond(a, "decline")} data-testid={`offer-decline-${a.id}`}>{de("Decline")}</KButton>
                                </div>
                            </div>
                        ))}
                    </div>
                </Panel>
            )}

            <div>
                <div className="font-display font-bold text-white mb-1">{de("Your Jobs")}</div>
                <p className="text-[11px] text-muted-foreground mb-3">{de("Player-workshop jobs run on a fixed schedule — you auto-work during your hours (even offline) and can't start other physical activities while on shift. Clock out early to free up (you forfeit the rest of today's pay and lose reliability).")}</p>
                {de(data.employments.length === 0 ? (
                    <EmptyState icon={Briefcase} title={de("Not employed by any player yet")} sub={de("Browse the Job Market and apply to a player-owned workshop.")} />
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {data.employments.map((e) => (
                            <Panel key={e.id} className="p-4" data-testid={`employment-${e.id}`}>
                                <div className="flex items-start justify-between mb-1">
                                    <span className="font-display font-bold text-white">{e.business_name}</span>
                                    <Pill tone="green">¤ {de(e.wage_per_hour)}{de("/h")}</Pill>
                                </div>
                                <div className="flex items-center gap-2 mb-2 flex-wrap">
                                    <span className="text-[11px] text-muted-foreground capitalize">{de(worldLabel(e.role || ""))}</span>
                                    {de(e.on_shift
                                        ? <Pill tone="green" data-testid={`emp-onshift-${e.id}`}>{de("On shift now")}</Pill>
                                        : <Pill tone="yellow" data-testid={`emp-offshift-${e.id}`}>{de("Off shift")}</Pill>)}
                                    {e.raise_due && <Pill tone="yellow" data-testid={`raise-due-${e.id}`}>{de("Raise due")}</Pill>}
                                </div>
                                <div className="text-[11px] text-neon-purple flex items-center gap-1 mb-2"><Clock className="w-3 h-3" /> {de(scheduleLabel(e.schedule))}</div>
                                {e.training_offer && (
                                    <div className="border border-neon-cyan/30 rounded-sm p-2 mb-2" data-testid={`training-offer-${e.id}`}>
                                        <div className="text-[11px] text-white mb-1.5 flex items-center gap-1"><GraduationCap className="w-3.5 h-3.5 text-neon-cyan" />{de(" Training offered: ")}{de(e.training_offer.label)} <span className="text-neon-green">(+{de(e.training_offer.skill_gain)} {de(e.training_offer.skill)})</span></div>
                                        <div className="flex gap-2">
                                            <KButton variant="green" className="!py-1 !px-2 !text-[11px] flex-1" loading={busy === e.id + "t"} onClick={() => respondTraining(e, "accept")} data-testid={`training-accept-${e.id}`}>{de("Accept")}</KButton>
                                            <KButton variant="ghost" className="!py-1 !px-2 !text-[11px]" onClick={() => respondTraining(e, "decline")} data-testid={`training-decline-${e.id}`}>{de("Decline")}</KButton>
                                        </div>
                                    </div>
                                )}
                                {e.pending_schedule && (
                                    <div className="border border-neon-yellow/30 rounded-sm p-2 mb-2" data-testid={`sched-proposal-${e.id}`}>
                                        <div className="text-[11px] text-white mb-1.5 flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-neon-yellow" />{de(" New schedule proposed: ")}{de(scheduleLabel(e.pending_schedule))}</div>
                                        <div className="flex gap-2">
                                            <KButton variant="green" className="!py-1 !px-2 !text-[11px] flex-1" loading={busy === e.id + "sc"} onClick={() => respondSchedule(e, "accept")} data-testid={`sched-accept-${e.id}`}>{de("Accept")}</KButton>
                                            <KButton variant="ghost" className="!py-1 !px-2 !text-[11px]" onClick={() => respondSchedule(e, "decline")} data-testid={`sched-decline-${e.id}`}>{de("Decline")}</KButton>
                                        </div>
                                    </div>
                                )}
                                <div className="grid grid-cols-4 gap-2 text-center text-[10px] mb-3">
                                    <div><div className="text-muted-foreground uppercase">{de("Perf")}</div><div className="font-mono text-neon-cyan">{de(Math.round(e.performance))}</div></div>
                                    <div><div className="text-muted-foreground uppercase">{de("Reliab")}</div><div className="font-mono text-neon-green">{de(Math.round(e.reliability))}</div></div>
                                    <div><div className="text-muted-foreground uppercase">{de("Hours")}</div><div className="font-mono text-neon-purple">{de(Math.round(e.total_hours_worked || 0))}{de("h")}</div></div>
                                    <div><div className="text-muted-foreground uppercase">{de("Earned")}</div><div className="font-mono text-white">¤ {de(Math.round(e.total_wages_earned))}</div></div>
                                </div>
                                {e.today && e.today.hours > 0 && (
                                    <div className="text-[10px] text-muted-foreground mb-3 border-l-2 border-neon-purple/40 pl-2" data-testid={`emp-today-${e.id}`}>{de("Today: ")}{de(e.today.hours)}{de("h worked · earned ")}<span className="text-neon-green">¤ {de(Math.round(e.today.wage))}</span>
                                    </div>
                                )}
                                {de(e.on_shift ? (
                                    <KButton variant="danger" className="w-full mb-2" loading={busy === e.id} onClick={() => clockOut(e)} data-testid={`clock-out-${e.id}`}><LogOut className="w-3.5 h-3.5" />{de(" Clock Out Early")}</KButton>
                                ) : (
                                    <div className="text-[10px] text-muted-foreground mb-2 text-center">{de("Off shift — auto-work resumes at your next scheduled start.")}</div>
                                ))}
                                <KButton variant="ghost" className="w-full" loading={busy === e.id + "q"} onClick={() => quit(e)} data-testid={`quit-${e.id}`}><LogOut className="w-3.5 h-3.5" />{de(" Quit Job")}</KButton>
                            </Panel>
                        ))}
                    </div>
                ))}
            </div>

            {pending.length > 0 && (
                <Panel className="p-4" data-testid="pending-apps">
                    <div className="font-display font-bold text-white mb-2">{de("Pending Applications")}</div>
                    {pending.map((a) => (
                        <div key={a.id} className="flex items-center justify-between gap-2 text-sm py-1.5 border-b border-white/5 last:border-0">
                            <span className="flex items-center gap-2 text-muted-foreground"><Clock className="w-3.5 h-3.5 text-neon-yellow" /> {a.business_name} — <span className="capitalize">{de(worldLabel(a.role || ""))}</span>{de(", awaiting response")}</span>
                            <KButton variant="ghost" className="!py-1 !px-2 text-[11px]" loading={busy === a.id + "w"} onClick={() => withdraw(a)} data-testid={`withdraw-app-${a.id}`}>{de("Withdraw")}</KButton>
                        </div>
                    ))}
                </Panel>
            )}
        </div>
    );
}

export default function JobMarket() {
    const [tab, setTab] = useState("mine");
    return (
        <div className="space-y-6">
            <SectionTitle icon={Store} kicker={de("Work for other players")} title={de("Player Job Market")}
                sub={de("Apply to workshops run by real players and accept offers. Each job has fixed working hours — you auto-work on schedule (even offline), and your skills and condition decide how much the workshop gains.")} />
            <div className="flex gap-2">
                <button onClick={() => setTab("market")} data-testid="jm-tab-market"
                    className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider rounded-sm border transition-colors",
                        tab === "market" ? "border-neon-cyan text-neon-cyan bg-neon-cyan/10" : "border-white/12 text-muted-foreground hover:text-white")}>
                    <Building2 className="w-3.5 h-3.5" />{de(" Job Market")}</button>
                <button onClick={() => setTab("mine")} data-testid="jm-tab-mine"
                    className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono uppercase tracking-wider rounded-sm border transition-colors",
                        tab === "mine" ? "border-neon-cyan text-neon-cyan bg-neon-cyan/10" : "border-white/12 text-muted-foreground hover:text-white")}>
                    <Briefcase className="w-3.5 h-3.5" />{de(" My Jobs")}</button>
            </div>
            {de(tab === "market" ? <MarketTab /> : <MyJobsTab />)}
        </div>
    );
}
