import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { nextStory, openStory, type DeckEdits, type OptionStory, type RoomStory } from '../../../core/deck/story';
import type { History } from '../../../core/history';
import type { RoomFile } from '../../../core/room/schema';
import { registerPendingSave } from '../../pendingSaves';

// DECK-01.2: notes the steps while a room is designed. The story belongs to each state of the
// room, so undo goes back to the story as it was then, and what was undone is no step.

const storyOf = new WeakMap<RoomFile, RoomStory>();
const newId = () => crypto.randomUUID();
const SAVE_MS = 900;

function storyFor(history: History<RoomFile>, saved: RoomStory | null): RoomStory {
  const states = [...history.past.map((p) => p.state), history.present];
  let i = states.length - 1;
  while (i > 0 && !storyOf.has(states[i]!)) i--;
  let story = storyOf.get(states[i]!) ?? openStory(saved, states[i]!, Date.now(), newId);
  storyOf.set(states[i]!, story);
  for (; i < states.length - 1; i++) {
    story = nextStory(story, states[i]!, states[i + 1]!, Date.now(), newId);
    storyOf.set(states[i + 1]!, story);
  }
  return story;
}

export function useStory(project: string, roomFolder: string, history: History<RoomFile> | null) {
  // undefined while it is being read; 'newer' when a newer plop. wrote it, which is left alone.
  const [saved, setSaved] = useState<RoomStory | null | 'newer' | undefined>(undefined);
  /** What the person changed on the steps screen, by option. Kept apart from the room's undo. */
  const [edits, setEdits] = useState<Record<string, DeckEdits>>({});
  useEffect(() => {
    let alive = true;
    window.plop.rooms.story(project, roomFolder).then((s) => { if (alive) setSaved(s); }, () => { if (alive) setSaved('newer'); });
    return () => { alive = false; };
  }, [project, roomFolder]);

  const story = useMemo<RoomStory | null>(() => {
    if (!history || saved === undefined) return null;
    const now = storyFor(history, saved === 'newer' ? null : saved);
    return { ...now, options: Object.fromEntries(Object.entries(now.options).map(([id, o]) => [id, edits[id] ? { ...o, deck: edits[id] } : o])) };
  }, [history, saved, edits]);

  // Saved soon after it changes, like the room itself. Just looking at a room writes nothing.
  const written = useRef<string | null>(null), waiting = useRef<RoomStory | null>(null);
  const save = useCallback(async () => {
    const latest = waiting.current;
    if (!latest) return;
    waiting.current = null;
    try { await window.plop.rooms.saveStory(project, roomFolder, latest); written.current = JSON.stringify(latest); } catch { waiting.current ??= latest; }
  }, [project, roomFolder]);
  useEffect(() => {
    if (!story || saved === 'newer') return;
    const text = JSON.stringify(story);
    written.current ??= saved ? JSON.stringify(saved) : '';
    const worth = saved || Object.values(story.options).some((o) => o.notes.length || JSON.stringify(o.deck) !== JSON.stringify({ off: [], words: {}, order: [], earlier: [] }));
    if (text === written.current || (!worth && !written.current)) { waiting.current = null; return; }
    waiting.current = story;
    const timer = setTimeout(() => void save(), SAVE_MS);
    return () => clearTimeout(timer);
  }, [story, saved, save]);
  useEffect(() => { const forget = registerPendingSave(save); return () => { forget(); void save(); }; }, [save]);

  const openId = history?.present.options.openId ?? '';
  const mine: OptionStory | null = story?.options[openId] ?? null;
  const setDeck = useCallback((change: (deck: DeckEdits) => DeckEdits) => {
    if (mine) setEdits((all) => ({ ...all, [openId]: change(all[openId] ?? mine.deck) }));
  }, [mine, openId]);
  return { mine, setDeck };
}
