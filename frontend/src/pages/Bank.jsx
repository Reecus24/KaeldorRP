import { de } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useGame } from "@/context/GameContext";
import { SectionTitle, Spinner, Panel, StatTile, Money } from "@/components/game/primitives";
import { KButton, KInput } from "@/components/game/controls";
import { money } from "@/lib/helpers";
import { Landmark, LineChart } from "lucide-react";
import { MarketPanel } from "@/components/game/MarketPanel";

export default function Bank() {
    const { player, act } = useGame();
    const [info, setInfo] = useState(null);
    const [dep, setDep] = useState("");
    const [wit, setWit] = useState("");
    const [loan, setLoan] = useState("");
    const [repay, setRepay] = useState("");
    const [busy, setBusy] = useState(false);

    const load = () => api.get("/bank").then(({ data }) => setInfo(data)).catch(() => {});
    useEffect(() => { load(); }, []);

    const run = async (fn, msg, clear) => {
        setBusy(true);
        const r = await act(fn, msg);
        await load();
        if (r.ok && clear) clear();
        setBusy(false);
    };

    if (!info) return <Spinner />;

    const limit = info.credit_limit ?? info.max_loan ?? 0;
    const used = info.credit_used ?? player.debt ?? 0;
    const available = info.credit_available ?? Math.max(0, limit - used);
    const rate = info.interest_daily ?? 0;
    const loanAmt = Number(loan) || 0;
    const newDebt = used + loanAmt;
    const overLimit = loanAmt > available;
    const usedPct = limit > 0 ? Math.min(100, (used / limit) * 100) : 0;

    return (
        <div className="space-y-6">
            <SectionTitle icon={Landmark} kicker={de("Money management")} title={de("Guild Vault")}
                sub={de("Move money, take loans for big plays, and pay down debt before interest buries you.")} />

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <StatTile label={de("Coin")} value={money(player.cash)} accent="#D1B579" />
                <StatTile label={de("Vault")} value={money(player.bank)} accent="#D1B579" />
                <StatTile label={de("Debt")} value={money(player.debt)} accent={player.debt > 0 ? "#DE8274" : "#9CA3AF"} sub={de(`${(rate * 100).toFixed(1)}% daily interest`)} />
                <StatTile label={de("Available Credit")} value={money(available)} accent="#D9B66B" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <Panel className="p-5 space-y-3">
                    <div className="font-display font-bold text-white">{de("Deposit / Withdraw")}</div>
                    <KInput type="number" label={de("Deposit to bank")} value={dep} onChange={(e) => setDep(e.target.value)} placeholder={de("0")} testid="deposit-input" />
                    <KButton className="w-full" loading={busy} onClick={() => run(() => api.post("/bank/deposit", { amount: Number(dep) }), "Deposited", () => setDep(""))} data-testid="deposit-button">{de("Deposit")}</KButton>
                    <KInput type="number" label={de("Withdraw to cash")} value={wit} onChange={(e) => setWit(e.target.value)} placeholder={de("0")} testid="withdraw-input" />
                    <KButton variant="ghost" className="w-full" loading={busy} onClick={() => run(() => api.post("/bank/withdraw", { amount: Number(wit) }), "Withdrew", () => setWit(""))} data-testid="withdraw-button">{de("Withdraw")}</KButton>
                </Panel>

                <Panel className="p-5 space-y-3">
                    <div className="font-display font-bold text-white">{de("Loans")}</div>

                    <div className="rounded-sm border border-white/10 bg-white/5 p-3 space-y-2" data-testid="credit-summary">
                        <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-mono">
                            <div><div className="text-muted-foreground uppercase">{de("Limit")}</div><div className="text-white tnum" data-testid="credit-limit">{de(money(limit))}</div></div>
                            <div><div className="text-muted-foreground uppercase">{de("Used")}</div><div className="text-neon-red tnum" data-testid="credit-used">{de(money(used))}</div></div>
                            <div><div className="text-muted-foreground uppercase">{de("Available")}</div><div className="text-neon-yellow tnum" data-testid="credit-available">{de(money(available))}</div></div>
                        </div>
                        <div className="h-2 w-full bg-white/5 border border-white/10 overflow-hidden rounded-sm">
                            <div className="h-full bg-neon-red/70 transition-all duration-500" style={{ width: `${usedPct}%` }} />
                        </div>
                        <p className="text-[11px] text-muted-foreground">{de("You can borrow up to ")}<span className="text-neon-yellow font-mono">{de(money(available))}</span>{de(" more. Your total credit limit is ")}<span className="text-white font-mono">{de(money(limit))}</span>{de(", of which ")}<span className="text-neon-red font-mono">{de(money(used))}</span>{de(" is already used.")}</p>
                        {info.blocked && (
                            <p className="text-[11px] text-neon-red font-mono" data-testid="credit-blocked">{de("Credit frozen: ")}{de((info.reasons || []).join(", "))}.</p>
                        )}
                        {!info.blocked && (info.reasons || []).length > 0 && (
                            <p className="text-[11px] text-muted-foreground">{de("Limited by: ")}{de((info.reasons || []).join(", "))}.</p>
                        )}
                    </div>

                    <KInput type="number" label={de("Take a loan")} value={loan} onChange={(e) => setLoan(e.target.value)} placeholder={de("0")} testid="loan-input" />
                    {loanAmt > 0 && (
                        <div className="rounded-sm border border-neon-yellow/20 bg-neon-yellow/5 p-3 text-[11px] font-mono space-y-1" data-testid="loan-preview">
                            <div className="flex justify-between"><span className="text-muted-foreground">{de("New loan")}</span><span className="text-white">{de(money(loanAmt))}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">{de("Current debt")}</span><span className="text-white">{de(money(used))}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">{de("Total debt after")}</span><span className="text-neon-red" data-testid="loan-new-debt">{de(money(newDebt))}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">{de("Interest")}</span><span className="text-white">{de((rate * 100).toFixed(1))}{de("%/day")}</span></div>
                            <div className="flex justify-between"><span className="text-muted-foreground">{de("Daily interest after")}</span><span className="text-neon-red">~{de(money(newDebt * rate))}{de("/day")}</span></div>
                            {de(overLimit
                                ? <div className="text-neon-red pt-1" data-testid="loan-over-limit">{de("Exceeds available credit (")}{de(money(available))}{de("). Repay debt or improve creditworthiness first.")}</div>
                                : <div className="text-muted-foreground pt-1">{de("Unpaid debt grows daily and lowers your credit limit. Miss payments and the bank cuts you off.")}</div>)}
                        </div>
                    )}
                    <KButton variant="yellow" className="w-full border border-neon-yellow text-neon-yellow hover:bg-neon-yellow hover:text-black" loading={busy}
                        disabled={info.blocked || loanAmt <= 0 || overLimit}
                        onClick={() => run(() => api.post("/bank/loan", { amount: loanAmt }), "Loan approved", () => setLoan(""))} data-testid="loan-button">{de("Borrow")}</KButton>

                    <KInput type="number" label={de("Repay debt")} value={repay} onChange={(e) => setRepay(e.target.value)} placeholder={de("0")} testid="repay-input" />
                    <KButton variant="green" className="w-full" loading={busy} disabled={player.debt <= 0} onClick={() => run(() => api.post("/bank/repay", { amount: Number(repay) }), "Debt repaid", () => setRepay(""))} data-testid="repay-button">{de("Repay")}</KButton>
                </Panel>
            </div>

            <div>
                <div className="flex items-center gap-1.5 mb-3 mt-2">
                    <LineChart className="w-4 h-4 text-neon-cyan" />
                    <span className="font-display font-bold text-white">{de("Commodity Exchange")}</span>
                    <span className="text-[11px] text-muted-foreground">{de("— buy low, sell high. Prices move in real time.")}</span>
                </div>
                <MarketPanel endpoint="/market/stocks" kind="stock" accent="#D1B579" />
            </div>
        </div>
    );
}
