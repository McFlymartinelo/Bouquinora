import { Link } from 'react-router';
import guide from '../../GUIDE.md?raw';
import { boldParts, type Part, readGuide } from '../lib/guide';
import { Icon } from '../ui/Icon';
import { BackBar } from '../ui/parts';

const CHAPTERS = readGuide(guide);
const Rich = ({ text }: { text: string }) => boldParts(text).map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));
export function Parts({ parts }: { parts: Part[] }) {
  return parts.map((part, i) => {
    if (part.kind === 'text') return <p key={i}><Rich text={part.text} /></p>;
    const items = part.items.map((item, j) => <li key={j}><Rich text={item} /></li>);
    return part.kind === 'steps' ? <ol key={i}>{items}</ol> : <ul key={i} className="dots">{items}</ul>;
  });
}
/** Étapes d'installation, reprises du mode d'emploi. */
export const installSteps = CHAPTERS.find(({ title }) => title.startsWith('Installer'))?.parts ?? [];

export const GuidePage = () => (
  <main className="page">
    <BackBar />
    <h1 className="title">Mode d’emploi</h1>
    <p className="soft">Touchez un titre pour lire la suite.</p>
    {CHAPTERS.map(({ title, parts }) => (
      <details key={title} className="card chapter">
        <summary><h2 className="section-title">{title}</h2><Icon name="next" size={20} /></summary>
        <div className="stack"><Parts parts={parts} /></div>
      </details>
    ))}
  </main>
);

export const AboutPage = () => (
  <main className="page">
    <BackBar />
    <h1 className="title">À propos</h1>
    <p>Bouquinora garde vos livres, vos notes et vos commentaires sur ce téléphone. Avec un compte, une copie est aussi gardée en ligne.</p>
    <p className="soft"><Link to="/confidentialite">Ce que devient ce que j’écris</Link></p>
    <p className="soft">Les informations et les couvertures viennent du <a href="https://catalogue.bnf.fr" target="_blank" rel="noreferrer">catalogue de la BnF</a> (Licence
      Ouverte) et d’<a href="https://openlibrary.org" target="_blank" rel="noreferrer">Open Library</a>.</p>
  </main>
);
