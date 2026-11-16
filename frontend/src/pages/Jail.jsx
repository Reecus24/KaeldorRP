import { de } from "@/lib/i18n";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useGame } from "@/context/GameContext";
import { SectionTitle, Spinner, Panel } from "@/components/game/primitives";
import { KButton } from "@/components/game/controls";
import { fmtDuration, money } from "@/lib/helpers";
import { Lock, Scale } from "lucide-react";

export default function Jail() {
    const { player, act, confinementRemaining } = useGame();
    const [info, setInfo] = useState(null);
    const [busy, setBusy] = useState(false);

    const load = () => api.get("/jail/status").then(({ data }) => setInfo(data)).catch(() => {});
    useEffect(() => { load(); }, [player?.status]);

    const inJail = player?.status === "jail";
    const remaining = confinementRemaining.jail;

    const bail = async () => {
        setBusy(true);
        await act(() => api.post("/jail/bail"), "You posted bail");
        await load();
        setBusy(false);
    };

    if (!player) return <Spinner />;

    return (
        <div className="space-y-6">
            <SectionTitle icon={Lock} kicker={de("Behind bars")} title={de("Dungeon")}
                sub={de("Get caught breaking the law and you'll do time here. You can wait it out, or post bail to walk free early.")} />

            {de(!inJail ? (
                <Panel className="p-10 text-center">
                    <Scale className="w-10 h-10 mx-auto text-neon-green/60 mb-3" />
                    <div className="font-display text-lg text-white">{de("You're a free citizen")}</div>
                    <div className="text-sm text-muted-foreground mt-1">{de("Keep it that way... or don't.")}</div>
                </Panel>
            ) : (
                <Panel className="p-8 text-center border-neon-red/40">
                    <Lock className="w-10 h-10 mx-auto text-neon-red mb-3 animate-pulse-dot" />
                    <div className="font-display font-bold text-xl text-white">{de("Locked Up")}</div>
                    <div className="font-mono text-4xl text-neon-red mt-4 tnum neon-text">
                        {de(remaining > 0 ? fmtDuration(remaining) : "Checking release…")}
                    </div>
                    <div className="text-sm text-muted-foreground mt-2">{de("remaining sentence")}</div>
                    <KButton variant="danger" className="mt-6" loading={busy} disabled={info && player.cash + player.bank < info.bail_cost} onClick={bail} data-testid="bail-button">{de("Post Bail · ")}{de(info ? money(info.bail_cost) : "…")}
                    </KButton>
                </Panel>
            ))}
        </div>
    );
}
