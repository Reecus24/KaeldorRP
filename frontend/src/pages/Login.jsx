import { de } from "@/lib/i18n";
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { KButton, KInput } from "@/components/game/controls";
import { errMessage } from "@/lib/api";
import { Shield as Zap } from "lucide-react";

import HERO from "@/assets/ashen-march.svg";

export default function Login() {
    const { login } = useAuth();
    const navigate = useNavigate();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);
        try {
            await login(email, password);
            navigate("/");
        } catch (err) {
            setError(errMessage(err));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen flex">
            <div className="hidden lg:block w-1/2 relative">
                <img src={HERO} alt={de("The mountains and old keep of the Ashen March")} className="absolute inset-0 w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-r from-[#101A16] via-[#101A16]/70 to-transparent" />
                <div className="absolute bottom-12 left-12 right-12">
                    <h2 className="font-display font-black tracking-tighter text-5xl text-white leading-none neon-text">{de("FROM FIELD")}<br />{de("TO LEGEND.")}</h2>
                    <p className="text-muted-foreground mt-4 max-w-md">{de("Begin as a peasant. Master a craft, build a guild, serve the Crown — or disappear into Thornwood. Time keeps moving whether you're online or not.")}</p>
                </div>
            </div>

            <div className="flex-1 flex items-center justify-center p-6 kael-grid bg-[#101A16]">
                <div className="w-full max-w-sm">
                    <div className="flex items-center gap-2 mb-8">
                        <Zap className="w-7 h-7 text-neon-cyan" />
                        <span className="font-display font-black tracking-tighter text-2xl">{de("KAELDOR")}<span className="text-neon-cyan">.</span></span>
                    </div>
                    <h1 className="font-display font-bold text-2xl mb-1">{de("Welcome back")}</h1>
                    <p className="text-sm text-muted-foreground mb-6">{de("Log in to continue your life in Kaeldor.")}</p>

                    <form onSubmit={submit} className="space-y-4">
                        <KInput label={de("Email")} type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder={de("you@kaeldor.com")} testid="login-email" />
                        <KInput label={de("Password")} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder={de("••••••••")} testid="login-password" />
                        {error && <div className="text-neon-red text-xs font-mono" data-testid="login-error">{de(error)}</div>}
                        <KButton type="submit" loading={loading} className="w-full py-3" testid="login-submit" data-testid="login-submit">{de("Enter Kaeldor")}</KButton>
                    </form>

                    <p className="text-sm text-muted-foreground mt-6">{de("New to the realm?")}{de(" ")}
                        <Link to="/register" className="text-neon-cyan hover:underline" data-testid="goto-register">{de("Create an account")}</Link>
                    </p>
                </div>
            </div>
        </div>
    );
}
