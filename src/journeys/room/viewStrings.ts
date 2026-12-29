export const viewStrings = {
  switchLabel: 'View',
  modes: { '2d': '2D plan', '3d': '3D', both: 'Side by side' } as const,
  plan: '2D plan',
  threeD: '3D',
  label3d: (label: string) => `${label}, in 3D`,
  readout: (from: string, height: string) => `From the corner ${from} · Height ${height}`,
  readoutSize: (w: string, h: string) => `${w} wide × ${h} high`,
  readoutAlong: (from: string) => `From the corner ${from}`,
  readoutBeam: (wall: string, near: string, far: string) => `${near} from wall ${wall} · ${far} on the other side`,
  readoutColumn: (wall: string, along: string, out: string) => `Along wall ${wall} ${along} · Out from it ${out}`,
  readoutCeiling: (along: string, out: string) => `Along wall A ${along} · Out from wall A ${out}`,
};
