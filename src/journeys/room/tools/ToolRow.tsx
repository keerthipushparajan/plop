import type { ReactNode } from 'react';
import { Icon, type IconName } from '../../../ui/components/Icon';
import { toolStrings as t } from './strings';
import type { Tool } from './tools';
import './tools.css';

const GROUPS: { tool: Tool; icon: IconName }[][] = [
  [{ tool: 'paint', icon: 'paint' }, { tool: 'wallpaper', icon: 'wallpaper' }, { tool: 'tiles', icon: 'tiles' }, { tool: 'curtains', icon: 'curtains' }],
  [{ tool: 'lights', icon: 'light' }, { tool: 'doors', icon: 'door' }, { tool: 'photos', icon: 'photo' }],
];

// VIEW-06.1: the row of named tools, always there, starting with Add a product.
export function ToolRow({ tool, onTool, addProduct }: { tool: Tool | null; onTool: (tool: Tool) => void; addProduct: ReactNode }) {
  return (
    <div className="tool-row" role="toolbar" aria-label={t.row}>
      {addProduct}
      {GROUPS.map((group) => [
        <span key={`bar-${group[0]!.tool}`} className="tool-row__bar" aria-hidden="true" />,
        ...group.map((g) => (
          <button key={g.tool} type="button" className="tool" aria-pressed={tool === g.tool} onClick={() => onTool(g.tool)}><Icon name={g.icon} />{t.tools[g.tool]}</button>
        )),
      ])}
    </div>
  );
}
