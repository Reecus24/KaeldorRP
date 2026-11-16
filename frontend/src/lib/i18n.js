import catalog from "@/locales/de.json";

// German is the game's display language. Identifiers, API payloads and form
// values never pass through this function. No DOM mutation or translation API.
const cache = new Map();
const escape = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const patterns = Object.entries(catalog).filter(([s]) => /\{\d+\}/.test(s) && s.replace(/\{\d+\}/g, "").trim().length > 3)
    .map(([source, target]) => {
        const ids = [...source.matchAll(/\{(\d+)\}/g)].map(m => m[1]);
        const pieces = source.split(/\{\d+\}/);
        return {prefix: pieces[0], literalLength: pieces.join("").length, expression: new RegExp("^" + pieces.map(escape).join("(.*?)") + "$"), ids, target};
    }).sort((a,b) => b.prefix.length - a.prefix.length || b.literalLength - a.literalLength);

export function de(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value.toLocaleString("de-DE", {maximumFractionDigits:4});
    if (typeof value !== "string" || !value.trim()) return value;
    if (/^-?\d+\.\d+$/.test(value)) return value.replace(".",",");
    if (cache.has(value)) return cache.get(value);
    const key = value.replace(/\s+/g, " ").trim();
    let translated = catalog[key];
    if (translated === undefined && /^[a-z_]+$/.test(key)) translated = catalog[key.replace(/_/g," ")];
    if (translated === undefined) {
        for (const p of patterns) {
            if (p.prefix && !key.startsWith(p.prefix)) continue;
            const match = p.expression.exec(key);
            if (!match) continue;
            // Captures may contain character names or quoted player writing.
            // Translate the surrounding sentence, never reinterpret its arguments.
            const args = Object.fromEntries(p.ids.map((id,i) => [id, /^-?\d+\.\d+$/.test(match[i+1]) ? match[i+1].replace('.', ',') : match[i+1]]));
            translated = p.target.replace(/\{(\d+)\}/g, (token,id) => args[id] ?? token);
            break;
        }
    }
    if (translated === undefined && key.includes(" · ")) translated = key.split(" · ").map(de).join(" · ");
    if (translated === undefined && key.includes(": ")) translated = key.split(": ").map(de).join(": ");
    const result = translated === undefined ? value : (value.match(/^\s*/)?.[0] || "") + translated + (value.match(/\s*$/)?.[0] || "");
    if (cache.size > 5000) cache.clear();
    cache.set(value,result);
    return result;
}

export const GAME_LOCALE = "de-DE";
