import { de } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "@/lib/api";
import { SectionTitle, Spinner, Panel, Pill, StatBar, Money, EmptyState } from "@/components/game/primitives";
import { KButton } from "@/components/game/controls";
import { money } from "@/lib/helpers";
import { Boxes, TrendingUp, TrendingDown, AlertTriangle, Hammer, Megaphone, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";

function activityInfo(act) {
    if (!act) return null;
    const start = new Date(act.started_at).getTime();
    const end = new Date(act.ends_at).getTime();
    const pct = Math.max(0, Math.min(100, ((Date.now() - start) / Math.max(1, end - start)) * 100));
    const remDays = Math.max(0, act.duration_days * (1 - pct / 100));
    const upgrade = act.type === "upgrade";
    return { upgrade, pct, remLabel: remDays < 0.1 ? "finishing…" : `${remDays.toFixed(1)}d left`, Icon: upgrade ? Hammer : Megaphone };
}

function BizCard({ b }) {
    const net = b.metrics?.net_day || 0;
    const ai = activityInfo(b.activity);
    const staff = (b.metrics?.employee_count || 0) + (b.metrics?.player_employee_count || 0);

    return (
        <Panel className={cn("p-5", b.bankrupt && "border-neon-red/50")} data-testid={`owned-biz-${b.id}`}>
            <div className="flex items-start justify-between gap-2 mb-3">
                <div>
                    <h3 className="font-display font-bold text-white text-lg leading-tight">{b.name}</h3>
                    <div className="flex items-center gap-2 mt-1 flex-wrap">
                        <Pill tone="cyan">{de("Lv ")}{de(b.level)}/{de(b.max_level)}</Pill>
                        <Pill tone="purple">{de("Mkt ")}{de(b.marketing_level)}</Pill>
                        {ai && <Pill tone={ai.upgrade ? "yellow" : "purple"}><ai.Icon className="w-3 h-3 mr-1" />{de(ai.upgrade ? "Upgrading" : "Campaign")}</Pill>}
                        {b.bankrupt && <Pill tone="red">{de("Bankrupt")}</Pill>}
                    </div>
                </div>
                <div className="text-right">
                    <div className="text-[10px] uppercase text-muted-foreground font-mono">{de("Net / day (est.)")}</div>
                    <div className={cn("font-mono text-lg tnum flex items-center gap-1 justify-end", net >= 0 ? "text-neon-green" : "text-neon-red")}>
                        {de(net >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />)}
                        {de(money(net))}
                    </div>
                </div>
            </div>

            {ai && (
                <div className="mb-3 border border-white/10 rounded-sm p-2.5" data-testid={`biz-activity-${b.id}`}>
                    <div className="flex items-center justify-between text-[11px] font-mono mb-1.5">
                        <span className="flex items-center gap-1.5 text-white"><ai.Icon className={cn("w-3.5 h-3.5", ai.upgrade ? "text-neon-yellow" : "text-neon-purple")} />
                            {de(ai.upgrade ? "Upgrading (income −50%)" : "Heralds campaign")}</span>
                        <span className="text-neon-cyan">{de(ai.remLabel)}</span>
                    </div>
                    <div className="h-1.5 bg-white/8 rounded-full overflow-hidden">
                        <div className={cn("h-full transition-all", ai.upgrade ? "bg-neon-yellow" : "bg-neon-purple")} style={{ width: `${ai.pct}%` }} />
                    </div>
                </div>
            )}

            <div className="grid grid-cols-3 gap-2 text-[11px] font-mono mb-3">
                <div><div className="text-muted-foreground">{de("Workshop cash")}</div><Money value={b.cash} /></div>
                <div><div className="text-muted-foreground">{de("Debt")}</div><span className="text-neon-red tnum">{de(money(b.debt))}</span></div>
                <div><div className="text-muted-foreground">{de("Staff")}</div><span className="text-white tnum">{de(staff)}</span></div>
            </div>

            <div className="mb-3"><StatBar label={de("Reputation")} value={b.reputation} color="#8EB89B" /></div>

            {b.metrics && (
                <div className="grid grid-cols-4 gap-2 text-center mb-3 py-2 border-y border-white/8">
                    <div><div className="text-[9px] uppercase text-muted-foreground">{de("Active")}</div><div className={cn("font-mono text-sm", b.metrics.coverage >= 0.9 ? "text-neon-green" : b.metrics.coverage < 0.6 ? "text-neon-red" : "text-neon-yellow")}>{de(Math.round((b.metrics.coverage || 0) * 100))}%</div></div>
                    <div><div className="text-[9px] uppercase text-muted-foreground">{de("Commodity")}</div><div className="font-mono text-sm text-neon-purple">{de(Math.round(b.metrics.products_in_stock || 0))}</div></div>
                    <div><div className="text-[9px] uppercase text-muted-foreground">{de("Satis.")}</div><div className="font-mono text-sm text-neon-cyan">{de(b.metrics.satisfaction)}%</div></div>
                    <div><div className="text-[9px] uppercase text-muted-foreground">{de("Total rev")}</div><div className="font-mono text-sm text-white" title={de("Lifetime revenue collected since purchase (not comparable to the per-day estimate)")}>{de(money(b.revenue_total))}</div></div>
                </div>
            )}
            {b.metrics && b.metrics.applicant_count > 0 && (
                <div className="text-[11px] text-neon-yellow font-mono mb-2">{de(b.metrics.applicant_count)}{de(" applicant(s) waiting")}</div>
            )}
            {b.bankrupt && (
                <div className="flex items-center gap-1 text-[11px] text-neon-red font-mono mb-2"><AlertTriangle className="w-3 h-3" />{de(" Open Manage to inject cash, revive, or sell.")}</div>
            )}

            {b.operations && <div className="mb-4 text-sm space-y-2"><div className="text-neon-cyan">{de("Available payout: ")}{de(money(b.operations.safe_to_collect))}</div><p className="text-xs text-muted-foreground">{de(b.operations.alerts[0]?.title || "Operations are on track")}{de(" · Reserve ")}{de(money(b.operations.reserve))}</p></div>}
            <Link to={`/businesses/${b.id}`} className="block">
                <KButton variant="primary" className="w-full" data-testid={`manage-${b.id}`}><Settings2 className="w-3.5 h-3.5" />{de(" Manage Workshop")}</KButton>
            </Link>
        </Panel>
    );
}

export default function OwnedBusinesses() {
    const [bizs, setBizs] = useState(null);

    const load = () => api.get("/businesses/owned").then(({ data }) => setBizs(data)).catch(() => setBizs([]));
    useEffect(() => { load(); }, []);

    if (!bizs) return <Spinner />;

    return (
        <div className="space-y-6">
            <SectionTitle icon={Boxes} kicker={de("Your empire")} title={de("My Workshops")}
                sub={de("A quick glance at each venture. Open Manage to collect profits, hire staff, upgrade, run word of mouth, buy materials or sell.")} />

            {de(bizs.length === 0 ? (
                <EmptyState icon={Boxes} title={de("You don't own any workshop yet")} sub={de("Visit the Workshop Marketplace to buy your first venture.")} />
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {[...bizs].sort((a, b) => (b.operations?.alerts.length || 0) - (a.operations?.alerts.length || 0)).map((b) => <BizCard key={b.id} b={b} />)}
                </div>
            ))}
            <Link to="/business-market"><KButton variant="ghost" data-testid="goto-market">{de("Buy another workshop →")}</KButton></Link>
        </div>
    );
}
