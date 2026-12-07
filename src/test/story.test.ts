import { describe, it, expect } from 'vitest';
import { DIALOGUES, ENDINGS, FATHERS_LOG, NPC_PORTRAITS } from '../game/dialogue';
import { ACT1_MISSIONS, ACT2_MISSIONS, ACT3_MISSIONS } from '../game/missions';
import { VILLAGES } from '../game/villages';

const SPECIAL = new Set(['narrator', 'father']);
const ALL_MISSIONS = [...ACT1_MISSIONS, ...ACT2_MISSIONS, ...ACT3_MISSIONS];

describe('story script integrity', () => {
  it('every sequence id matches its key and has lines', () => {
    for (const [key, seq] of Object.entries(DIALOGUES)) {
      expect(seq.id).toBe(key);
      expect(seq.lines.length).toBeGreaterThan(0);
    }
  });

  it('every speaker is a known NPC (or narrator / father)', () => {
    for (const seq of Object.values(DIALOGUES)) {
      for (const line of seq.lines) {
        expect(SPECIAL.has(line.speaker) || !!NPC_PORTRAITS[line.speaker], `${seq.id}: ${line.speaker}`).toBe(true);
      }
    }
  });

  it('choices only appear on the last line, and every branch leads somewhere real', () => {
    for (const seq of Object.values(DIALOGUES)) {
      seq.lines.forEach((line, i) => {
        if (!line.choices) return;
        expect(i, `${seq.id} has choices mid-sequence`).toBe(seq.lines.length - 1);
        for (const c of line.choices) {
          if (c.nextId) expect(DIALOGUES[c.nextId], `${seq.id} → ${c.nextId}`).toBeDefined();
          if (c.action) expect(ENDINGS[c.action], `${seq.id} → ${c.action}`).toBeDefined();
        }
      });
    }
  });

  it('every ending is reachable from the finale', () => {
    const reachable = new Set<string>();
    const seen = new Set<string>();
    const walk = (id: string) => {
      if (seen.has(id)) return;
      seen.add(id);
      for (const line of DIALOGUES[id].lines) {
        for (const c of line.choices ?? []) {
          if (c.action) reachable.add(c.action);
          if (c.nextId) walk(c.nextId);
        }
      }
    };
    walk('stranger_finale');
    expect([...reachable].sort()).toEqual(Object.keys(ENDINGS).sort());
  });

  it('missions point at dialogue that exists', () => {
    for (const m of ALL_MISSIONS) {
      if (m.onCompleteDialogue) expect(DIALOGUES[m.onCompleteDialogue], m.id).toBeDefined();
    }
  });

  it("there is a father's log page for every base port", () => {
    for (const v of VILLAGES) {
      expect(FATHERS_LOG[v.id], v.id).toBeDefined();
      expect(FATHERS_LOG[v.id].lines.length).toBeGreaterThan(1);
    }
  });

  it('no gendered references to the player in the script', () => {
    // The player character can be anyone; earlier text called them "she".
    const all = Object.values(DIALOGUES).flatMap(s => s.lines.map(l => l.text)).join('\n');
    expect(all).not.toMatch(/If she asks/);
    expect(all).not.toMatch(/let her\b/);
  });
});
