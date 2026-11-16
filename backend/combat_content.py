"""Seed templates only. Owner edits and empty collections survive restarts."""

COMBAT_CONFIG = {
    "enabled": True, "max_players": 2, "turn_timeout_seconds": 120,
    "session_minutes": 60, "min_health": 20, "base_success": 0.65,
    "chance_per_skill": 0.035, "chance_per_power": 0.002,
    "exhaustion_penalty": 0.15, "injury_penalty": 0.1,
    "min_success": 0.05, "max_success": 0.95, "weapon_damage_factor": 0.15,
    "enemy_min_hit": 0.05, "enemy_max_hit": 0.95, "guard_hit_penalty": 0.02,
    "armor_factor": 0.5, "fatigue_per_round": 1, "skill_xp_per_action": 3,
    "army_strength_factor": 0.2, "army_cohesion_factor": 0.05,
    "army_supply_factor": 0.05, "army_noise": 6,
    "army_pressure_factor": 0.2, "army_supply_per_round": 2,
    "army_morale_per_loss": 0.5, "history_limit": 30,
}


def outcome(id, name, success, weight, **effects):
    return dict(id=id, name=name, active=True, success=success, weight=weight,
                description=name + ".", effects=effects)


OUTCOMES = [
    outcome("strike", "Clean hit", True, 7, damage=1, enemy_morale=-5),
    outcome("strong_strike", "Decisive hit", True, 2, damage=1.6, enemy_morale=-12),
    outcome("glancing", "Glancing blow", False, 5, damage=0.3),
    outcome("parried", "Turned aside", False, 4),
    outcome("countered", "Caught by a counter", False, 1, counter=0.6),
    outcome("guarded", "A firm guard", True, 1, guard=12),
    outcome("shaken_guard", "A shaky guard", False, 1, guard=5),
    outcome("disarmed", "Weapon knocked aside", True, 1, guard=10, enemy_morale=-18, damage=0.3),
    outcome("rallied", "Your companion finds an opening", True, 1, support=0.15, guard=5),
    outcome("help_failed", "The opening closes", False, 1, guard=2),
    outcome("healed", "Bleeding staunched", True, 1, heal=10),
    outcome("bandage_slips", "A hurried dressing", False, 1, heal=2),
    outcome("intimidated", "Their resolve wavers", True, 1, enemy_morale=-35),
    outcome("unmoved", "They stand their ground", False, 1),
    outcome("escaped", "You reach safety", True, 1, escape=True),
    outcome("escape_failed", "Your path is cut off", False, 1),
    outcome("surrendered", "You lay down your arms", True, 1, surrender=True),
    outcome("objective", "Your task turns the tide", True, 3, army_progress=18, army_morale=6, damage=0.5),
    outcome("heroic_task", "A moment of courage", True, 1, army_progress=28, army_morale=10, guard=5),
    outcome("task_setback", "The line gives ground", False, 1, army_progress=-5, army_morale=-6),
]


def action(id, name, skill, cost, damage, results, **extra):
    return dict(id=id, name=name, description=name + " and respond to the opening.", active=True,
                skill=skill, min_skill=1, energy_cost=cost, base_damage=damage,
                chance_bonus=0, target="enemy", modes=["encounter", "army"],
                enemy_types=[], outcomes=results, **extra)


ACTIONS = [
    action("attack", "Measured attack", "fitness", 5, 12, ["strike","strong_strike","glancing","parried","countered"]),
    action("defend", "Hold your guard", "fitness", 0, 0, ["guarded","shaken_guard"]),
    action("disarm", "Disarm or drive back", "street_smarts", 7, 6, ["disarmed","parried","countered"]),
    action("support", "Cover a companion", "fitness", 3, 0, ["rallied","help_failed"]),
    action("heal", "Field dressing", "medicine", 4, 0, ["healed","bandage_slips"]),
    action("intimidate", "Threaten or drive away", "charisma", 3, 0, ["intimidated","unmoved"]),
    action("flee", "Find a way out", "survival", 2, 0, ["escaped","escape_failed"]),
    action("surrender", "Lay down your arms", "charisma", 0, 0, ["surrendered"]),
    action("hold_line", "Hold the line", "fitness", 6, 6, ["objective","heroic_task","task_setback"]),
    action("scout", "Scout the flank", "survival", 4, 0, ["objective","task_setback"]),
    action("rally", "Rally the company", "management", 5, 0, ["heroic_task","task_setback"]),
]
for a in ACTIONS:
    if a["id"] in ("support","heal"): a["target"] = "ally"
    if a["id"] == "heal": a["min_skill"] = 2
    if a["id"] == "rally": a["min_skill"] = 3
    if a["id"] in ("hold_line","scout","rally"): a["modes"] = ["army"]
    if a["id"] in ("defend","flee","surrender"): a["target"] = "self"
    if a["id"] == "surrender": a["enemy_types"] = ["human"]


def enemy(id, name, kind, hp, damage, difficulty, flee, **extra):
    return dict(id=id, name=name, active=True, kind=kind, health=hp, armor=0,
                damage=damage, difficulty=difficulty, accuracy=0.65, morale=100,
                flee_health_pct=flee, flee_morale=20,
                description="A dangerous opponent. Watch its resolve as well as its health.",
                moves=[{"name":"Press the attack", "weight":3, "damage_multiplier":1, "hit_bonus":0},
                       {"name":"A committed lunge", "weight":1, "damage_multiplier":1.5, "hit_bonus":-0.15}], **extra)


ENEMIES = [
    enemy("sparring_partner", "Yard instructor", "human", 45, 2, 1, 0),
    enemy("wolf", "Hungry wolf", "animal", 38, 9, 2, 0.25),
    enemy("boar", "Territorial boar", "animal", 65, 13, 3, 0.15),
    enemy("bandit", "Road bandit", "human", 55, 10, 3, 0.35),
    enemy("watchman", "Town watchman", "human", 70, 10, 4, 0.1),
    enemy("soldier", "Trained foot soldier", "human", 80, 12, 5, 0.1),
]
ENEMIES[2]["description"] = "It guards its territory. Driving it away can be safer than closing in."
ENEMIES[3]["description"] = "It wants an easy profit. A wounded or frightened bandit may flee."
ENEMIES[4]["description"] = "The watch seeks an arrest. Surrender or defeat may mean time in the dungeon."

ARMY_UNITS = [
    {"id":"militia", "name":"Village militia", "active":True, "strength":8,"morale":65,"cohesion":50,"supply":70},
    {"id":"regulars", "name":"Crown infantry", "active":True, "strength":13,"morale":80,"cohesion":80,"supply":80},
    {"id":"raiders", "name":"Thornwood raiders", "active":True, "strength":11,"morale":60,"cohesion":45,"supply":55},
]


def encounter(id, name, enemy_id, regions, **extra):
    d = dict(id=id,name=name,active=True,mode="encounter",description="Choose your approach. You can invite one companion before committing.",
             regions=regions, opponents=[{"enemy_id":enemy_id,"count":1}],
             max_rounds=6, cooldown_minutes=180, faction_id=None, min_rank=0,
             terrain="Open ground", terrain_bonus=0, actions=[a["id"] for a in ACTIONS if "encounter" in a["modes"]],
             rewards={"coins":20,"xp":25,"renown":0,"items":{}},
             defeat={"health":0,"energy":0,"coins_fraction":0,"captivity_minutes":0},
             retreat={"health":0,"energy":0,"coins_fraction":0,"captivity_minutes":0})
    d.update(extra)
    return d


ENCOUNTERS = [
    encounter("practice", "The training yard", "sparring_partner", ["millhaven"],
              description="Practice safely against the instructor, alone or with a friend. No coin reward.",
              rewards={"coins":0,"xp":10,"renown":0,"items":{}}, cooldown_minutes=60),
    encounter("wolves", "Wolves at Willowbank", "wolf", ["greenfields","ironwood"]),
    encounter("wild_boar", "A boar on the path", "boar", ["greenfields","ironwood"]),
    encounter("road_bandits", "The toll-road ambush", "bandit", ["millhaven","ironwood","oldwatch"],
              opponents=[{"enemy_id":"bandit","count":2}], rewards={"coins":55,"xp":40,"renown":0,"items":{"protein_bar":2}}),
    encounter("watch_arrest", "Stand against the watch", "watchman", ["millhaven","reedharbour"],
              description="Resisting the watch has consequences. Defeat or surrender leads to confinement.",
              defeat={"health":0,"energy":0,"coins_fraction":0.1,"captivity_minutes":60}),
    encounter("bridge", "Hold Willow Bridge", "soldier", ["oldwatch","millhaven"], mode="army", faction_id="crown",
              description="Protect the crossing while the baggage train withdraws. Your task can succeed even if the army retreats.",
              max_rounds=6, actions=[a["id"] for a in ACTIONS],
              rewards={"coins":80,"xp":60,"renown":20,"service_minutes":60,"items":{}},
              army={"friendly":[{"unit_id":"militia","count":8},{"unit_id":"regulars","count":2}],
                    "enemy":[{"unit_id":"raiders","count":12}], "objective_target":60,"starting_progress":0,
                    "terrain_advantage":4,"phases":[{"name":"Reconnaissance","rounds":1,"pressure":0.5},
                    {"name":"Hold the crossing","rounds":3,"pressure":1},
                    {"name":"Cover the withdrawal","rounds":2,"pressure":1.3}]}),
]

COMBAT_CONTENT = {"combat_enemies":("combat_enemies",ENEMIES), "combat_actions":("combat_actions",ACTIONS),
                  "combat_outcomes":("combat_outcomes",OUTCOMES), "combat_encounters":("combat_encounters",ENCOUNTERS),
                  "army_units":("army_units",ARMY_UNITS)}
