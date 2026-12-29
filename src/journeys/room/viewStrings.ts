export const viewStrings = {
  switchLabel: 'view',
  modes: { '2d': '2d plan', '3d': '3d', both: 'side by side' } as const,
  plan: '2d plan',
  threeD: '3d',
  label3d: (label: string) => `${label}, in 3d`,
  readout: (from: string, height: string) => `from the corner ${from} · height ${height}`,
  readoutSize: (w: string, h: string) => `${w} wide × ${h} high`,
  readoutAlong: (from: string) => `from the corner ${from}`,
  readoutBeam: (wall: string, near: string, far: string) => `${near} from wall ${wall} · ${far} on the other side`,
  readoutColumn: (wall: string, along: string, out: string) => `along wall ${wall} ${along} · out from it ${out}`,
  readoutCeiling: (along: string, out: string) => `along wall a ${along} · out from wall a ${out}`,
};
