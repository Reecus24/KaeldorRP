# Combat & Battles

Open **Combat & Battles** from the main navigation. The first encounter is the
training yard in Millhaven. Prepare a party, let your companion join from the same
location, then begin. The host may also begin alone. Both players submit one action
per round. Support resolves first, followed by other player actions, enemy moves
and (in army battles) the battlefield phase. The round resolves only once.

Choose an opponent, inspect the available actions and their outcome distribution,
then commit. Actions can damage, defend, help, heal, intimidate, flee, surrender or
advance an army objective. Skill requirements are enforced on the server. Animal
opponents do not accept the human surrender action. Emergency surrender exits the
fighting and accepts defeat consequences; it does not grant a free successful
escape. An escaped or surrendered player observes until their party finishes.

## Owner controls

**Owner Sandbox → Combat Sandbox** contains five editable collections:

| Collection | Controls |
| --- | --- |
| `combat_enemies` | NPC/animal names, health, armor, damage, accuracy, difficulty, resolve, flight thresholds, weighted moves |
| `combat_actions` | Skills and minimum levels, costs, base damage, targets, enemy types, modes, outcome IDs |
| `combat_outcomes` | Name, narrative, success/setback pool, weight and composable effects |
| `combat_encounters` | Locations, opponents, terrain, rounds, faction/rank gates, cooldown, rewards, defeat/retreat consequences, army composition/phases |
| `army_units` | Unit strength, morale, cohesion and supply |

Quick fields edit numeric/text/boolean values. Advanced JSON also edits arrays,
references and future fields. New templates can be created and existing templates
disabled or deleted. Seed receipts preserve intentionally empty collections.
Deleting or disabling a referenced definition blocks **new** encounters with a
setup message. Repair that reference or remove it from the template. Existing
encounters retain their complete content snapshot.

**Gameplay Tuning → Config → combat** exposes the global calculation, party limit,
mitigation, training XP, deadlines, session limit and army pressure. The army's
unit quantities and phase rounds live in its encounter definition. Phase lengths
must add up to `max_rounds`. Two players are the current maximum.

The Owner preview uses the same live probability function and never grants
rewards. Raise its skill level to compare chances; set an outcome's weight to zero
to exclude it from future fights. Positive weights are normalized separately in
the success and setback pools. An empty pool contributes no results; an action
with no positive-weight outcomes is unavailable.

## Units and effects

- Chances and percentage thresholds use 0–1. Health/energy/morale use 0–100.
- `cooldown_minutes`, `captivity_minutes` and reward `service_minutes` are **game
  minutes**, converted using the world time scale at encounter creation.
- `turn_timeout_seconds` is **real seconds**. Zero waits for all active players.
  `session_minutes` is a **real-minute** cap, including party formation, so an
  abandoned encounter cannot lock a character forever.
- Missing turns choose `defend`; if it was removed, disabled, empty or unaffordable,
  that player holds position without receiving a fallback guard or XP bonus.
- Outcome `damage` multiplies action base damage plus equipped weapon contribution;
  enemy armor reduces it. `counter` multiplies enemy base damage against the actor.
- `guard` absorbs damage for the current round and lowers enemy hit chance.
  `support` adds to the recipient's next action's success chance, capped at 1.
- `heal` restores health up to 100; it does not revive a downed participant.
  `enemy_morale`, `army_progress` and `army_morale` are signed changes.
  `escape` and `surrender` remove the actor from further fighting.
- `coins_fraction` removes a fraction of carried cash on the configured defeat or
  retreat; it does not touch bank funds. Positive captivity sends a surviving
  character to the dungeon. Collapse uses the existing infirmary settings.

Combat health/energy costs, normal needs decay and recovery share the chronological
player engine. Needs are also projected inside each encounter to stop an offline,
exhausted or collapsed companion from acting with stale resources. Skills and gear
are captured on entry. Equipment changes, travel, work and other gameplay mutations
are blocked during an encounter; RP chat and Owner tools remain available.

## Armies and rewards

The bridge battle requires the Crownwarden oath. Actions such as scouting, holding
the line and rallying advance a personal objective. Unit strength, cohesion,
supply, terrain and a bounded random contribution determine battlefield pressure;
losses reduce strength/morale and phases consume supply. A completed objective can
earn rewards even when the army withdraws. Both results appear in the chronicle.

Victory coins are **one pool**, divided between eligible party members. Items are
distributed once, round-robin; XP/renown are per eligible character. Escaped or
surrendered characters receive no victory spoils. Successful faction objectives
can grant editable service minutes. All effects/rewards are recorded on the battle
before any player consumes them. Each player's cursor prevents duplicate costs or
rewards on refresh/retry. A battle lease serializes shared turns; player leases
serialize character application, without acquiring a companion's player lease.

Final chronicles include rolls, chances, outcomes and a small stored combat memory
for future local-AI integration. No external AI service is called. This implements
individual/co-op encounters and abstract army battles, not tactical unit movement,
PvP, permanent death or territorial conquest. Timers resolve lazily on requests;
their recorded event time remains the scheduled deadline, including offline.
