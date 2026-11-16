"""Authoritative, shared encounter snapshots and timestamped per-character effects.

Only the encounter lease writes a battle. It never writes another player's document.
Each character consumes the durable effect ledger under their own player lease in
the ordinary chronological needs engine. This works on standalone MongoDB too.
"""
from copy import deepcopy
from datetime import timedelta
import random
import re
from math import isfinite

from game_models import clamp, now_utc
from combat_content import COMBAT_CONTENT, COMBAT_CONFIG

COLLECTIONS = set(COMBAT_CONTENT)
RNG = random.SystemRandom()


def number(d, key, lo=0, hi=1000000, integer=False):
    v = d.get(key)
    if isinstance(v, bool) or not isinstance(v, (int,float)) or not isfinite(v) or not lo <= v <= hi or (integer and int(v)!=v):
        raise ValueError(f"{key}: expected {'whole ' if integer else ''}number between {lo} and {hi}")
    return v


def identifier(v):
    if not isinstance(v,str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,80}",v):
        raise ValueError("Use an ID with 1–80 letters, digits, hyphens or underscores")


def ids(v):
    if not isinstance(v,list) or len(v)>100: raise ValueError("Expected a list of at most 100 IDs")
    for x in v: identifier(x)
    if len(set(v))!=len(v): raise ValueError("IDs must not be repeated")


def text(d,key):
    if not isinstance(d.get(key),str) or not 1<=len(d[key].strip())<=2000: raise ValueError(f"{key}: enter text (up to 2000 characters)")


def validate_settings(d):
    for key in COMBAT_CONFIG:
        if key=="enabled":
            if not isinstance(d.get(key),bool): raise ValueError("combat.enabled must be true or false")
        else: number(d,key,0,1000000)
    for key in ("base_success","min_success","max_success","enemy_min_hit","enemy_max_hit","exhaustion_penalty","injury_penalty"):
        number(d,key,0,1)
    number(d,"max_players",1,2,True); number(d,"history_limit",1,100,True)
    number(d,"session_minutes",1,1440); number(d,"turn_timeout_seconds",0,86400)
    number(d,"min_health",0,100)
    if d["min_success"]>d["max_success"] or d["enemy_min_hit"]>d["enemy_max_hit"]: raise ValueError("Minimum chance cannot exceed maximum")


def validate_definition(kind,d):
    try:
        _validate_definition(kind,d)
    except (KeyError,TypeError,AttributeError) as exc:
        raise ValueError("Incomplete combat template; start from a template and keep required objects and lists") from exc


def _validate_definition(kind,d):
    identifier(d.get("id")); text(d,"name")
    if not isinstance(d.get("active",True),bool): raise ValueError("active must be true or false")
    if kind=="combat_outcomes":
        number(d,"weight")
        if not isinstance(d.get("success"),bool): raise ValueError("success must be true or false")
        text(d,"description")
        effects=d.get("effects")
        if not isinstance(effects,dict): raise ValueError("effects must be an object")
        for k in ("damage","counter","guard","heal","support"):
            if k in effects: number(effects,k,0,1 if k=="support" else 10000)
        for k in ("enemy_morale","army_progress","army_morale"):
            if k in effects: number(effects,k,-10000,10000)
        for k in ("escape","surrender"):
            if k in effects and not isinstance(effects[k],bool): raise ValueError(k+" must be true or false")
    elif kind=="combat_actions":
        identifier(d.get("skill")); text(d,"description")
        for k in ("energy_cost","base_damage"): number(d,k)
        number(d,"min_skill",0,10000,True);number(d,"chance_bonus",-1,1)
        ids(d.get("outcomes"));ids(d.get("modes"));ids(d.get("enemy_types"))
        if not set(d["modes"])<={"encounter","army"} or not set(d["enemy_types"])<={"human","animal"}: raise ValueError("Unsupported mode or enemy type")
        if d.get("target") not in ("enemy","self","ally"):raise ValueError("target must be enemy, self or ally")
    elif kind=="combat_enemies":
        text(d,"description")
        if d.get("kind") not in ("human","animal"):raise ValueError("kind must be human or animal")
        for k in ("health","armor","damage","difficulty"):number(d,k,1 if k=="health" else 0,10000)
        number(d,"accuracy",0,1);number(d,"morale",0,100);number(d,"flee_morale",0,100);number(d,"flee_health_pct",0,1)
        moves=d.get("moves")
        if not isinstance(moves,list) or len(moves)>30:raise ValueError("moves must be a list of up to 30 moves")
        for move in moves:
            text(move,"name");number(move,"weight");number(move,"damage_multiplier",0,100);number(move,"hit_bonus",-1,1)
    elif kind=="army_units":
        number(d,"strength",0,10000)
        for k in ("morale","cohesion","supply"):number(d,k,0,100)
    elif kind=="combat_encounters":
        text(d,"description");text(d,"terrain");ids(d.get("regions"));ids(d.get("actions"))
        if d.get("mode") not in ("encounter","army"):raise ValueError("Choose encounter or army")
        number(d,"max_rounds",1,30,True);number(d,"cooldown_minutes",0,100000);number(d,"terrain_bonus",-1,1);number(d,"min_rank",0,100,True)
        if d.get("faction_id") is not None:identifier(d["faction_id"])
        opponents=d.get("opponents")
        if not isinstance(opponents,list) or not 1<=len(opponents)<=8:raise ValueError("Define 1–8 opponent groups")
        for o in opponents:identifier(o.get("enemy_id"));number(o,"count",1,8,True)
        if sum(o["count"] for o in opponents)>8:raise ValueError("At most eight opponents per encounter")
        for k in ("coins","xp","renown"):number(d["rewards"],k)
        if "service_minutes" in d["rewards"]:number(d["rewards"],"service_minutes",0,10000)
        if not isinstance(d["rewards"].get("items"),dict):raise ValueError("Reward items must map item IDs to quantities")
        for key,v in d["rewards"]["items"].items():identifier(key);number({key:v},key,0,1000,True)
        for key in ("defeat","retreat"):
            for k in ("health","energy"):number(d[key],k,-100,100)
            number(d[key],"coins_fraction",0,1);number(d[key],"captivity_minutes",0,100000)
        if d["mode"]=="army":
            army=d.get("army",{})
            for side in ("friendly","enemy"):
                if not isinstance(army.get(side),list) or not 1<=len(army[side])<=20:raise ValueError("Each army needs 1–20 unit groups")
                for group in army[side]:identifier(group.get("unit_id"));number(group,"count",1,1000,True)
            number(army,"objective_target",1);number(army,"starting_progress");number(army,"terrain_advantage",-10000,10000)
            phases=army.get("phases")
            if not isinstance(phases,list) or not 1<=len(phases)<=10:raise ValueError("Define 1–10 battle phases")
            for phase in phases:text(phase,"name");number(phase,"rounds",1,30,True);number(phase,"pressure",0,10)
            if sum(p["rounds"] for p in phases)!=d["max_rounds"]:raise ValueError("Phase rounds must add up to max_rounds")


def weighted(rows,rng=None):
    rng=rng or RNG
    rows=[r for r in rows if r.get("active",True) and r["weight"]>0]
    total=sum(r["weight"] for r in rows)
    if not total:return None
    value=rng.random()*total
    for row in rows:
        value-=row["weight"]
        if value<0:return row
    return rows[-1]


async def snapshot(db,definition,cfg):
    """All references resolve at creation; later edits affect new encounters only."""
    validate_definition("combat_encounters",definition)
    result={"definition":deepcopy(definition),"settings":deepcopy(cfg["combat"]),"time_scale":cfg["time_scale"],"actions":{},"outcomes":{},"enemies":[],
            "needs_config":{k:deepcopy(cfg[k]) for k in ("decay","needs","time_scale")}}
    for aid in definition["actions"]:
        a=await db.combat_actions.find_one({"id":aid,"active":{"$ne":False}},{"_id":0})
        if not a:raise ValueError(f"Missing or disabled combat action: {aid}")
        validate_definition("combat_actions",a)
        if definition["mode"] not in a["modes"]:continue
        result["actions"][aid]=a
        for oid in a["outcomes"]:
            o=await db.combat_outcomes.find_one({"id":oid,"active":{"$ne":False}},{"_id":0})
            if not o:raise ValueError(f"Missing or disabled outcome: {oid}")
            validate_definition("combat_outcomes",o);result["outcomes"][oid]=o
    for group in definition["opponents"]:
        e=await db.combat_enemies.find_one({"id":group["enemy_id"],"active":{"$ne":False}},{"_id":0})
        if not e:raise ValueError("An opponent is missing or disabled")
        validate_definition("combat_enemies",e)
        for _ in range(group["count"]):
            result["enemies"].append({**deepcopy(e),"key":"enemy_"+str(len(result["enemies"])),"max_health":e["health"],"status":"active"})
    for item in definition["rewards"]["items"]:
        if not await db.items.find_one({"id":item}):raise ValueError(f"Reward item is missing: {item}")
    if definition["mode"]=="army":
        army={"progress":definition["army"]["starting_progress"]}
        for side in ("friendly","enemy"):
            groups=[]
            for g in definition["army"][side]:
                u=await db.army_units.find_one({"id":g["unit_id"],"active":{"$ne":False}},{"_id":0})
                if not u:raise ValueError("An army unit is missing or disabled")
                validate_definition("army_units",u);groups.append({**u,"count":g["count"]})
            count=sum(g["count"] for g in groups)
            army[side]={"units":groups,"strength":sum(g["count"]*g["strength"] for g in groups),
                        **{k:sum(g["count"]*g[k] for g in groups)/count for k in ("morale","cohesion","supply")}}
        result["army"]=army
    return result


def active_members(b):return [p for p in b["members"].values() if p["status"]=="active"]
def active_enemies(b):return [e for e in b["enemies"] if e["status"]=="active"]


def advance_needs(b,at):
    """Predict idle needs without reading or writing a peer's live character.

    Real characters apply the same decay in their chronological engine; this
    projection prevents an offline, exhausted companion from fighting forever.
    Combat effects themselves remain in the durable ledger, never charged here.
    """
    from game_engine import parse_dt,decay_needs,game_hours
    for m in b["members"].values():
        if m["status"]!="active" or "needs" not in m:continue
        dt=max(0,(at-parse_dt(m["needs_at"])).total_seconds())
        m["needs"].update(health=m["health"],energy=m["energy"])
        decay_needs(m["needs"],game_hours(dt,b["time_scale"]),b["needs_config"],False,False,
                    mood_bonus=m.get("housing_mood",0),stop_at_collapse=True)
        m.update(health=m["needs"]["health"],energy=m["needs"]["energy"],needs_at=at.isoformat())
        if m["health"]<=0:m["status"]="downed"


def distribution(b,actor,action,enemy):
    s=b["settings"];level=actor["skills"].get(action["skill"],{}).get("level",1)
    parts={"base":s["base_success"],"skill":(level-enemy["difficulty"])*s["chance_per_skill"],
           "equipment":actor["power"]*s["chance_per_power"],"terrain":b["definition"]["terrain_bonus"],
           "action":action["chance_bonus"],"support":actor.get("support",0),
           "exhaustion":-s["exhaustion_penalty"]*(1-actor["energy"]/100),
           "injury":-s["injury_penalty"]*(1-actor["health"]/100)}
    chance=clamp(sum(parts.values()),s["min_success"],s["max_success"])
    pools={v:[b["outcomes"][i] for i in action["outcomes"] if b["outcomes"][i]["success"]==v and b["outcomes"][i]["weight"]>0] for v in (True,False)}
    if not pools[True]:chance=0
    if not pools[False]:chance=1 if pools[True] else 0
    rows=[]
    for success,pool in pools.items():
        total=sum(o["weight"] for o in pool)
        for o in pool:rows.append({"id":o["id"],"name":o["name"],"description":o["description"],"effects":o["effects"],"chance":(chance if success else 1-chance)*o["weight"]/total})
    return {"success":chance,"modifiers":parts,"outcomes":rows}


def action_reason(b,actor,a,enemy,target):
    if actor["status"]!="active":return "You are no longer fighting."
    if enemy.get("status")=="defeated" or enemy.get("status")=="fled":
        if a["target"]=="enemy" and not any("army_progress" in b["outcomes"][oid]["effects"] for oid in a["outcomes"]):
            return "No opponent remains. Support your party or work on the army objective."
    if actor["energy"]<a["energy_cost"]:return "Not enough energy."
    if actor["skills"].get(a["skill"],{}).get("level",1)<a["min_skill"]:
        from localization import de
        return f"Requires {de(a['skill'].replace('_', ' '))} level {a['min_skill']}."
    if a["enemy_types"] and enemy["kind"] not in a["enemy_types"]:return "This approach does not work on this opponent."
    if a["target"]=="ally" and (not target or target["status"]!="active"):return "Choose a companion still in the fight."
    if not distribution(b,actor,a,enemy)["outcomes"]:return "This action's outcome picker is empty."
    return ""


def effect(b,pid,at,**values):
    b["effects"].append({"seq":len(b["effects"])+1,"player_id":pid,"at":at.isoformat(),**values})


def log(b,at,message,**extra):b["log"].append({"round":b["round"],"at":at.isoformat(),"message":message,**extra})


def hurt(b,actor,amount,at):
    damage=min(actor["health"],max(0,amount));actor["health"]-=damage
    if damage:effect(b,actor["id"],at,health=-damage)
    if actor["health"]<=0:actor["status"]="downed"
    return round(damage,2)


def finish(b,result,at):
    if b["status"]=="finished":return
    b.update(status="finished",result=result,finished_at=at.isoformat(),choices={},deadline=None)
    army=b.get("army")
    if army:
        army["objective_won"]=army["progress"]>=b["definition"]["army"]["objective_target"]
        army["result"]="victory" if army["friendly"]["morale"]>0 and army["friendly"]["strength"]>=army["enemy"]["strength"] and army["friendly"]["morale"]>=army["enemy"]["morale"] else "withdrawal"
        log(b,at,f"Army: {army['result']}. Personal objective: {'secured' if army['objective_won'] else 'lost'}.")
    winners=[m for m in b["members"].values() if m["status"] in ("active","downed") and result=="victory"]
    reward=b["definition"]["rewards"]
    loot={m["id"]:{} for m in winners}
    for key,quantity in reward["items"].items():
        for i in range(quantity):
            if winners:
                dest=loot[winners[i%len(winners)]["id"]];dest[key]=dest.get(key,0)+1
    for m in b["members"].values():
        won=m in winners
        consequence=b["definition"]["retreat" if m["status"]=="escaped" or result in ("withdrawal","expired") else "defeat"]
        if result=="cancelled":consequence={}
        settlement={"result":"victory" if won else m["status"] if m["status"]!="active" else result,
                    "name":b["definition"]["name"],"encounter_id":b["id"],"army":deepcopy(army),
                    "coins":reward["coins"]/len(winners) if won else 0,"xp":reward["xp"] if won else 0,
                    "renown":reward["renown"] if won else 0,"items":loot.get(m["id"],{}),
                    "consequence":{} if won else consequence}
        effect(b,m["id"],at,settlement=settlement)
    log(b,at,"Encounter ended: "+result+".")


def phase(b):
    n=b["round"]
    for p in b["definition"]["army"]["phases"]:
        n-=p["rounds"]
        if n<=0:return p
    return b["definition"]["army"]["phases"][-1]


def advance_army(b,at,rng):
    army=b["army"];f=army["friendly"];e=army["enemy"];s=b["settings"];p=phase(b)
    pressure=((f["strength"]-e["strength"])*s["army_strength_factor"]+
              (f["cohesion"]-e["cohesion"])*s["army_cohesion_factor"]+
              (f["supply"]-e["supply"])*s["army_supply_factor"]+
              b["definition"]["army"]["terrain_advantage"]+(rng.random()*2-1)*s["army_noise"])*p["pressure"]
    army["progress"]=max(0,army["progress"]+pressure*s["army_pressure_factor"])
    for side,loss in ((f,max(0,-pressure)),(e,max(0,pressure))):
        side["strength"]=max(0,side["strength"]-loss)
        side["morale"]=clamp(side["morale"]-loss*s["army_morale_per_loss"])
        side["supply"]=max(0,side["supply"]-s["army_supply_per_round"])
    log(b,at,f"{p['name']}: objective {round(army['progress'],1)} / {b['definition']['army']['objective_target']}. Advance {pressure:+.1f}.")


def resolve_round(b,at,rng=None):
    rng=rng or RNG;s=b["settings"]
    advance_needs(b,at)
    # Support actions resolve before attacks; this order is visible in the UI.
    chosen=list(b["choices"].items())
    chosen.sort(key=lambda pair:0 if b["actions"].get(pair[1]["action_id"],{}).get("target")=="ally" else 1)
    for pid,choice in chosen:
        actor=b["members"][pid]
        if actor["status"]!="active":continue
        action=b["actions"].get(choice["action_id"])
        enemies=active_enemies(b)
        if not enemies and "army" not in b:break
        enemy=next((e for e in enemies if e["key"]==choice.get("enemy_id")),enemies[0] if enemies else b["enemies"][0])
        target=b["members"].get(choice.get("ally_id"),actor)
        if not action or action_reason(b,actor,action,enemy,target):
            log(b,at,actor["name"]+" holds position; their action is unavailable.");continue
        forecast=distribution(b,actor,action,enemy);roll=rng.random();cursor=roll;selected=forecast["outcomes"][-1]
        for row in forecast["outcomes"]:
            cursor-=row["chance"]
            if cursor<0:selected=row;break
        fx=selected["effects"];actor["support"]=0;actor["energy"]-=action["energy_cost"]
        effect(b,pid,at,energy=-action["energy_cost"],fatigue=s["fatigue_per_round"],skill=action["skill"],skill_xp=s["skill_xp_per_action"])
        if "needs" in actor:actor["needs"]["fatigue"]=clamp(actor["needs"]["fatigue"]+s["fatigue_per_round"])
        actor["actions_taken"]+=1
        damage=max(0,(action["base_damage"]+actor["weapon_power"]*s["weapon_damage_factor"])*fx.get("damage",0)-enemy["armor"]) if fx.get("damage",0)>0 else 0
        enemy["health"]=max(0,enemy["health"]-damage);enemy["morale"]=clamp(enemy["morale"]+fx.get("enemy_morale",0))
        recipient=target if action["target"]=="ally" else actor
        recipient["guard"]=recipient.get("guard",0)+fx.get("guard",0)
        recipient["support"]=min(1,recipient.get("support",0)+fx.get("support",0))
        healing=min(100-recipient["health"],fx.get("heal",0));recipient["health"]+=healing
        if healing:effect(b,recipient["id"],at,health=healing)
        counter=hurt(b,actor,max(0,enemy["damage"]*fx.get("counter",0)-actor["armor"]*s["armor_factor"]),at) if enemy["status"]=="active" else 0
        if fx.get("escape") and actor["status"]=="active":actor["status"]="escaped"
        if fx.get("surrender") and actor["status"]=="active":actor["status"]="surrendered"
        if "army" in b:
            b["army"]["progress"]=max(0,b["army"]["progress"]+fx.get("army_progress",0))
            b["army"]["friendly"]["morale"]=clamp(b["army"]["friendly"]["morale"]+fx.get("army_morale",0))
        log(b,at,f"{actor['name']} · {action['name']}: {selected['name']}. Damage {round(damage,1)}, healing {round(healing,1)}, counter {counter}.",roll=roll,success_chance=forecast["success"],outcome=selected["id"],description=selected["description"])
    for enemy in active_enemies(b):
        if enemy["health"]<=0:enemy["status"]="defeated"
        elif enemy["morale"]<=enemy["flee_morale"] or enemy["health"]/enemy["max_health"]<=enemy["flee_health_pct"]:enemy["status"]="fled"
        if enemy["status"]!="active":
            log(b,at,enemy["name"]+": "+enemy["status"]+".")
            continue
        targets=active_members(b)
        if not targets:break
        target=targets[min(len(targets)-1,int(rng.random()*len(targets)))]
        move=weighted(enemy["moves"],rng)
        if not move:continue
        chance=clamp(enemy["accuracy"]+move["hit_bonus"]-target.get("guard",0)*s["guard_hit_penalty"],s["enemy_min_hit"],s["enemy_max_hit"])
        roll=rng.random();damage=0
        if roll<chance:damage=hurt(b,target,max(0,enemy["damage"]*move["damage_multiplier"]-target["armor"]*s["armor_factor"]-target.get("guard",0)),at)
        log(b,at,f"{enemy['name']} · {move['name']} → {target['name']}: {damage} damage.",roll=roll,success_chance=chance)
    for m in b["members"].values():m["guard"]=0
    if "army" in b:advance_army(b,at,rng)
    if not active_members(b):finish(b,"defeat",at)
    elif "army" in b and b["army"]["friendly"]["morale"]<=0:finish(b,"victory" if b["army"]["progress"]>=b["definition"]["army"]["objective_target"] else "withdrawal",at)
    elif "army" not in b and not active_enemies(b):finish(b,"victory",at)
    elif b["round"]>=b["definition"]["max_rounds"]:finish(b,"victory" if "army" in b and b["army"]["progress"]>=b["definition"]["army"]["objective_target"] else "withdrawal",at)
    else:
        b["round"]+=1;b["choices"]={};b["deadline"]=(at+timedelta(seconds=s["turn_timeout_seconds"])).isoformat() if s["turn_timeout_seconds"] else None


def expire(b,at):
    from game_engine import parse_dt
    # Deadline resolution uses its scheduled time, never the polling time.
    while b["status"]=="active" and b.get("deadline") and parse_dt(b["deadline"])<=min(at,parse_dt(b["expires_at"])):
        due=parse_dt(b["deadline"])
        for m in active_members(b):b["choices"].setdefault(m["id"],{"action_id":"defend"})
        resolve_round(b,due)
    if b["status"]!="finished" and parse_dt(b["expires_at"])<=at:
        finish(b,"cancelled" if b["status"]=="lobby" else "expired",parse_dt(b["expires_at"]))


async def load_battle(db,bid,at=None):
    from player_lock import player_operation
    async with player_operation(db,"combat:"+bid):
        b=await db.combat_battles.find_one({"id":bid},{"_id":0})
        if b:
            before=deepcopy(b);expire(b,at or now_utc())
            if b!=before:await db.combat_battles.replace_one({"id":bid},deepcopy(b))
        return b


async def apply_pending(db,p,cfg,b,at):
    """Called at event boundaries by advance_player_time, before collapse handling."""
    from game_engine import parse_dt,add_money,charge,ledger_add,add_skill_xp,add_player_xp,real_seconds
    cursor=p.get("combat_cursor",0)
    for event in b["effects"]:
        if event["seq"]<=cursor or parse_dt(event["at"])>at:continue
        p["combat_cursor"]=event["seq"]
        if event["player_id"]!=p["id"]:continue
        for key in ("health","energy","fatigue"):
            if key in event:p[key]=clamp(p[key]+event[key])
        if event.get("skill"):add_skill_xp(p,event["skill"],event["skill_xp"],cfg)
        reward=event.get("settlement")
        if not reward:continue
        add_money(p,reward["coins"]);ledger_add(p,"expedition_income",reward["coins"]);add_player_xp(p,reward["xp"],cfg)
        for key,count in reward["items"].items():p["inventory"][key]=p["inventory"].get(key,0)+count
        if (p.get("faction") or {}).get("id")==b["definition"].get("faction_id") and p.get("faction"):
            p["faction"]["renown"]+=reward["renown"]
            if reward["result"]=="victory":p["faction"]["service_hours"]+=b["definition"]["rewards"].get("service_minutes",0)/60
        if reward["result"]!="cancelled":
            meta=p.setdefault("stats_meta",{});meta["expeditions_done"]=meta.get("expeditions_done",0)+1
        consequence=reward["consequence"]
        for key in ("health","energy"):p[key]=clamp(p[key]+consequence.get(key,0))
        loss=max(0,p["cash"])*consequence.get("coins_fraction",0)
        p["cash"]-=loss
        if loss:ledger_add(p,"other_expenses",loss)
        if consequence.get("captivity_minutes",0)>0 and p["health"]>0 and p.get("status")!="hospital":
            p["status"]="jail";p["jail_until"]=(parse_dt(event["at"])+timedelta(seconds=real_seconds(consequence["captivity_minutes"],b["time_scale"]))).isoformat()
        p["combat_reports"]= [{**deepcopy(reward),"at":event["at"],"rounds":b["round"],"log":deepcopy(b["log"])}]+p.get("combat_reports",[])[:b["settings"]["history_limit"]-1]
        p["combat_id"]=None
        # A small memory record is kept for later NPC/AI integration.
        memories=p.setdefault("world",{}).setdefault("combat_memories",[])
        memories.append({"encounter":reward["name"],"result":reward["result"],"at":event["at"]})
        p["world"]["combat_memories"]=memories[-b["settings"]["history_limit"]:]
