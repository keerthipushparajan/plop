import { promises as fs } from 'node:fs';
import { join } from 'node:path';
import { roomStorySchema, STORY_FILE, STORY_SCHEMA_VERSION, type RoomStory } from '../../core/deck/story';
import { writeFileAtomic } from './atomicWrite';

// DECK-01.2: the small text file with a room's steps, beside its room.plop.json.

/** The room's story, or null when there is none that can be read. Throws for one from a newer plop. */
export async function readStory(roomDir: string): Promise<RoomStory | null> {
  const raw = await fs.readFile(join(roomDir, STORY_FILE), 'utf8').then((s) => JSON.parse(s) as { schemaVersion?: unknown }, () => null).catch(() => null);
  if (typeof raw?.schemaVersion === 'number' && raw.schemaVersion > STORY_SCHEMA_VERSION) throw new Error('Made by a newer plop.');
  return roomStorySchema.safeParse(raw).data ?? null;
}

export async function writeStory(roomDir: string, input: unknown): Promise<void> {
  const text = JSON.stringify(roomStorySchema.parse(input));
  // CLAUDE.md 7.4: never over one from a newer plop.
  await readStory(roomDir);
  // Only beside a room that is there.
  await fs.access(join(roomDir, 'room.plop.json'));
  await writeFileAtomic(join(roomDir, STORY_FILE), `${text}\n`);
}
