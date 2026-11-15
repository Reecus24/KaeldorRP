import { de } from "@/lib/i18n";
import { worldLabel } from "@/lib/helpers";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useGame } from "@/context/GameContext";
import { SectionTitle, Spinner, Panel, Pill, StatBar } from "@/components/game/primitives";
import { KButton } from "@/components/game/controls";
import { SKILL_LABELS, scheduleLabel, computeGameTime, fmtShiftClock, nextShiftStart } from "@/lib/helpers";
import { BadgeCheck, TrendingUp, Hammer as Briefcase, Clock, Castle as Building2, LogOut, AlertTriangle, CalendarClock, X } from "lucide-react";

export default function CurrentJob() {
    const { state, player, act, refresh } = useGame();
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(false);

    const load = () => api.get("/jobs/current").then(({ data }) => setData(data)).catch(() => setData({ job: null }));
    useEffect(() => { load(); }, [player?.job?.job_id]);

    const blocked = ["jail", "hospital"].includes(player?.status);

    const register = async (shift) => {
        setBusy(true);
        await act(() => api.post("/jobs/register-shift", { shift_id: shift.id }), `Signed up for ${shift.name}`);
        await load();
        setBusy(false);
    };
    const cancelShift = async () => {
        setBusy(true);
        await act(() => api.post("/jobs/cancel-shift"), "Shift sign-up cancelled");
        await load();
        setBusy(false);
    };
    const clockOut = async (e) => {
        setBusy(true);
        await act(() => api.post(`/jobs/employment/${e.id}/clock-out`), "You clocked out early");
        await load();
        setBusy(false);
    };
    const promote = async () => {
        setBusy(true);
        await act(() => api.post("/jobs/promote"), "You got promoted!");
        await load();
        setBusy(false);
    };
    const quit = async () => {
        setBusy(true);
        await act(() => api.post("/jobs/quit"), "You quit your job");
        await load();
        setBusy(false);
    };

    if (!data) return <Spinner />;

    const npc = data.npc;
    const playerJobs = data.player_jobs || [];

    if (!npc && playerJobs.length === 0) {
        return (
            <div className="space-y-6">
                <SectionTitle icon={BadgeCheck} title={de("My Trade")} sub={de("You don't have a job yet.")} />
                <Panel className="p-10 text-center">
                    <Briefcase className="w-10 h-10 mx-auto text-muted-foreground/40 mb-3" />
                    <p className="text-muted-foreground mb-4">{de("Get hired at the Guild Noticeboard, or work for a real player in the Job Market.")}</p>
                    <div className="flex gap-2 justify-center">
                        <Link to="/jobs"><KButton>{de("Browse Jobs")}</KButton></Link>
                        <Link to="/job-market"><KButton variant="ghost">{de("Player Job Market")}</KButton></Link>
                    </div>
                </Panel>
            </div>
        );
    }

    const j = npc?.details || {};
    const job = npc?.job;
    const promo = npc?.promotion;
    const gt = computeGameTime(state);
    const gameHour = gt ? gt.getUTCHours() : 0;

    return (
        <div className="space-y-6">
            <SectionTitle icon={BadgeCheck} kicker={de("Where you work")} title={de(npc ? job.title : "Your Employment")}
                sub={de(npc && playerJobs.length > 0 ? "You hold both an NPC job and player-workshop work — shifts can't overlap." : undefined)} />

            {playerJobs.length > 0 && (
                <Panel className="p-5" data-testid="current-player-jobs">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <Building2 className="w-4 h-4 text-neon-purple" />
                        <span className="font-display font-bold text-white">{de("Player-Workshop Employment")}</span>
                        <Pill tone="cyan">{de("Auto-work on schedule")}</Pill>
                    </div>
                    <p className="text-[11px] text-muted-foreground mb-3">{de("You work automatically during your scheduled hours — wages and workshop output accrue in real time, even while offline. You can't start other physical activities (sleep, travel, courses, other shifts) while on shift. Clock out early to free up, but you forfeit the rest of today's pay and take a reliability hit.")}</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {playerJobs.map((e) => (
                            <div key={e.id} className="p-3 border border-white/10 rounded-sm" data-testid={`cur-emp-${e.id}`}>
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-display font-bold text-white text-sm">{e.business_name}</span>
                                    <Pill tone="green">¤ {de(e.wage_per_hour)}{de("/h")}</Pill>
                                </div>
                                <div className="text-[11px] text-muted-foreground capitalize mb-1">{de(worldLabel(e.role || ""))} · {de(Math.round(e.total_hours_worked || 0))}{de("h worked · perf ")}{de(Math.round(e.performance))}</div>
                                <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                                    <Pill tone="purple"><Clock className="w-3 h-3 mr-0.5" />{de(scheduleLabel(e.schedule))}</Pill>
                                    {de(e.on_shift
                                        ? <Pill tone="green" data-testid={`cur-emp-onshift-${e.id}`}>{de("On shift now")}</Pill>
                                        : <Pill tone="yellow" data-testid={`cur-emp-offshift-${e.id}`}>{de("Off shift")}</Pill>)}
                                </div>
                                {e.today && e.today.hours > 0 && (
                                    <div className="text-[10px] text-muted-foreground mb-2 border-l-2 border-neon-purple/40 pl-2" data-testid={`cur-emp-today-${e.id}`}>{de("Today: ")}{de(e.today.hours)}{de("h · earned ")}<span className="text-neon-green">¤ {de(Math.round(e.today.wage))}</span>
                                    </div>
                                )}
                                {de(e.on_shift ? (
                                    <KButton variant="danger" className="w-full" loading={busy} onClick={() => clockOut(e)} data-testid={`clock-out-${e.id}`}>
                                        <LogOut className="w-3.5 h-3.5" />{de(" Clock Out Early")}</KButton>
                                ) : (
                                    <Link to="/job-market"><KButton variant="ghost" className="w-full" data-testid={`cur-emp-manage-${e.id}`}>{de("Manage in Guild Contracts")}</KButton></Link>
                                ))}
                            </div>
                        ))}
                    </div>
                </Panel>
            )}

            {npc && (
            <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Panel className="p-5">
                    <div className="flex items-center justify-between mb-4">
                        <div className="flex items-center gap-2">
                            <span className="font-display font-bold text-white">{de("Your Position")}</span>
                            <Pill tone="purple">{de("Tier ")}{de(j.tier || 1)}</Pill>
                        </div>
                        <span className="font-mono text-neon-green text-lg tnum">¤ {de(j.hourly_wage)}{de("/h")}</span>
                    </div>
                    <div className="space-y-3">
                        <StatBar label={de("Reliability")} value={job.reliability || 50} color="#D1B579" />
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{de("Hours worked")}</span>
                            <span className="font-mono text-white tnum" data-testid="hours-worked">{de(Math.round(job.hours_worked || 0))}{de("h")}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-muted-foreground">{de("Shifts worked")}</span>
                            <span className="font-mono text-white tnum">{de(job.shifts_worked || 0)}</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                            {Object.keys(j.skill_xp || {}).map((s) => <Pill key={s} tone="cyan">{de(SKILL_LABELS[s] || s)}</Pill>)}
                        </div>
                    </div>
                    <KButton variant="danger" className="w-full mt-5" onClick={quit} loading={busy} data-testid="quit-job-button">{de("Quit Job")}</KButton>
                </Panel>

                <Panel className="p-5">
                    <div className="flex items-center gap-2 mb-4">
                        <CalendarClock className="w-4 h-4 text-neon-cyan" />
                        <span className="font-display font-bold text-white">{de("Sign Up for a Shift")}</span>
                    </div>
                    {de(player?.registered_shift ? (
                        <div className="border border-neon-green/40 bg-neon-green/5 rounded-sm p-3" data-testid="registered-shift">
                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                                <BadgeCheck className="w-4 h-4 text-neon-green" />
                                <span className="font-display font-bold text-white text-sm">{de(player.registered_shift.shift_name)}</span>
                                <Pill tone="green">{de("Signed up")}</Pill>
                            </div>
                            <p className="text-[11px] text-muted-foreground mb-3">{de("Starts automatically at ")}<span className="text-white font-mono">{de(String(player.registered_shift.start_hour).padStart(2, "0"))}:00</span>{de(" game time (")}{de(player.registered_shift.duration_hours)}{de("h). Make sure you're free then — if you're busy, you'll miss the shift.")}</p>
                            <KButton variant="danger" className="w-full" onClick={cancelShift} loading={busy} data-testid="cancel-shift-button">
                                <X className="w-3.5 h-3.5" />{de(" Cancel Sign-Up")}</KButton>
                        </div>
                    ) : blocked ? (
                        <p className="text-sm text-neon-yellow font-mono">{de("You're in ")}{de(player.status)}{de(". You can't sign up for shifts right now.")}</p>
                    ) : (
                        <>
                            <p className="text-[11px] text-muted-foreground mb-3">{de("You must sign up ")}<span className="text-white">{de("before")}</span>{de(" a shift begins — you can't jump into one after it's started. When the start time arrives, your character clocks in automatically. Night and long shifts pay more but carry higher accident risk.")}</p>
                            <div className="grid grid-cols-1 gap-2">
                                {(j.shift_options || []).filter((s) => typeof s === "object" && s !== null).map((s) => {
                                    const est = Math.round((j.hourly_wage || 0) * s.duration_hours * (state?.effectiveness || 1) * (s.pay_multiplier || 1));
                                    const highRisk = (s.injury_risk || 0) >= 0.1;
                                    const startAt = nextShiftStart(state, Number(s.start_hour ?? (s.start_window?.min_hour ?? 8)));
                                    const startsIn = startAt ? Math.max(0, Math.round((startAt.getTime() - Date.now()) / 60000)) : null;
                                    return (
                                        <div key={s.id} className="border border-white/12 rounded-sm p-3" data-testid={`shift-option-${s.id}`}>
                                            <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                                                <span className="font-display font-bold text-white text-sm">{s.name}</span>
                                                <span className="font-mono text-neon-green tnum">~¤ {de(est)}</span>
                                            </div>
                                            <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
                                                <Pill tone="cyan">{de(s.duration_hours)}{de("h")}</Pill>
                                                <Pill><Clock className="w-3 h-3 mr-0.5" />{de(fmtShiftClock(s))}</Pill>
                                                {Number(s.pay_multiplier) !== 1 && <Pill tone="green">×{de(s.pay_multiplier)}{de(" pay")}</Pill>}
                                                {Number(s.xp_multiplier) !== 1 && <Pill tone="purple">×{de(s.xp_multiplier)}{de(" XP")}</Pill>}
                                                {de(highRisk
                                                    ? <Pill tone="red"><AlertTriangle className="w-3 h-3 mr-0.5" />{de("High risk")}</Pill>
                                                    : (s.injury_risk > 0 ? <Pill tone="yellow">{de("Low risk")}</Pill> : null))}
                                            </div>
                                            <KButton variant="green" className="w-full" onClick={() => register(s)} loading={busy} data-testid={`register-shift-${s.id}`}>{de("Sign Up")}{de(startsIn != null ? ` · starts in ${startsIn >= 60 ? `${Math.round(startsIn / 60)}h` : `${startsIn}m`}` : "")}
                                            </KButton>
                                        </div>
                                    );
                                })}
                            </div>
                        </>
                    ))}
                </Panel>
            </div>

            {promo && promo.target && (
                <Panel className="p-5 border-neon-purple/30" data-testid="promotion-panel">
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                        <TrendingUp className="w-4 h-4 text-neon-purple" />
                        <span className="font-display font-bold text-white">{de("Promotion: ")}{de(promo.target.title)}</span>
                        <Pill tone="cyan">{de("Tier ")}{de(promo.target.tier)}</Pill>
                        <span className="font-mono text-neon-green ml-auto">¤ {de(promo.target.hourly_wage)}{de("/h")}</span>
                    </div>

                    <div className="mb-3">
                        <div className="flex justify-between items-center text-[11px] font-mono mb-1.5">
                            <span className="uppercase tracking-wider text-muted-foreground">{de("Hours worked toward promotion")}</span>
                            <span className="text-white tnum" data-testid="promo-hours">{de(Math.round(promo.have_hours))} / {de(promo.need_hours)}{de("h")}</span>
                        </div>
                        <div className="h-2.5 w-full bg-white/5 border border-white/10 overflow-hidden rounded-sm">
                            <div className="h-full transition-all duration-500 rounded-sm"
                                style={{ width: `${Math.min(100, (promo.have_hours / (promo.need_hours || 1)) * 100)}%`, backgroundColor: "#B6A0CC", boxShadow: "0 0 10px #B6A0CC88" }} />
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-3">
                        <Pill tone={promo.hours_met ? "green" : "yellow"}>{de(promo.need_hours)}{de("h worked")}</Pill>
                        {Object.entries(promo.requirements?.skills || {}).map(([s, l]) => <Pill key={s} tone="cyan">{de(SKILL_LABELS[s] || s)}{de(" Lv ")}{de(l)}</Pill>)}
                        {(promo.requirements?.education || []).map((e) => <Pill key={e}>{de(worldLabel(e))}</Pill>)}
                        {promo.requirements?.reputation && <Pill>{de("Rep ")}{de(promo.requirements.reputation)}</Pill>}
                        <Pill tone={promo.reliability >= (promo.requirements?.min_reliability || 55) ? "green" : "yellow"}>{de("Reliability ")}{de(promo.reliability)}</Pill>
                    </div>

                    {de(promo.eligible ? (
                        <KButton variant="primary" onClick={promote} loading={busy} data-testid="promote-button">{de("Accept Promotion")}</KButton>
                    ) : (
                        <div className="space-y-1" data-testid="promotion-blocked">
                            {promo.hours_met && <div className="text-[11px] text-neon-cyan font-mono">{de("You have enough hours, but you still need:")}</div>}
                            {promo.reasons.map((r, i) => <div key={i} className="text-[11px] text-neon-yellow font-mono">• {de(r)}</div>)}
                        </div>
                    ))}
                </Panel>
            )}
            </>
            )}
        </div>
    );
}
