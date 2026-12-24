import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Icon, type IconName } from './Icon';

/* Lignes des réglages : une icône, un nom et la valeur actuelle. */
type Line = { icon: IconName; title: string; hint?: string };
const Text = ({ title, hint }: Omit<Line, 'icon'>) => <span><b>{title}</b>{hint && <small>{hint}</small>}</span>;

export const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="group"><h2 className="section-title">{title}</h2><ul className="settings">{children}</ul></section>
);
export const Row = ({ icon, title, hint, to, state, picture }: Line & { to: string; state?: unknown; picture?: ReactNode }) => (
  <li><Link className="setting" to={to} state={state} preventScrollReset={Boolean(state)}><Icon name={icon} /><Text title={title} hint={hint} />{picture && <span className="setting-picture">{picture}</span>}<Icon name="next" size={20} /></Link></li>
);
export const Action = ({ icon, title, hint, onClick }: Line & { onClick: () => void }) => (
  <li><button type="button" className="setting" onClick={onClick}><Icon name={icon} /><Text title={title} hint={hint} /><Icon name="next" size={20} /></button></li>
);
export const Toggle = ({ icon, title, hint, on, onChange }: Line & { on: boolean; onChange: (on: boolean) => void }) => (
  <li><button type="button" role="switch" aria-checked={on} className="setting" onClick={() => onChange(!on)}><Icon name={icon} /><Text title={title} hint={hint} /><i className="toggle" /></button></li>
);
