/** Commandes du serveur : `sauvegarde` copie la base, `mot-de-passe adresse` crée un lien pour en choisir un nouveau. */
import path from 'node:path';
import { createAccounts } from './accounts.ts';
import { openDatabase } from './db.ts';

const { DATA_DIR = 'data', PUBLIC_URL = 'http://localhost:3000' } = process.env;
const [command, value] = process.argv.slice(2);
const db = openDatabase(path.join(DATA_DIR, 'bouquinora.db'));
if (command === 'sauvegarde') {
  const file = path.join(DATA_DIR, `sauvegarde-${new Date().toISOString().replace(/[:.]/g, '-')}.db`);
  db.prepare('VACUUM INTO ?').run(file);
  console.log(file);
} else if (command === 'mot-de-passe' && value) {
  const code = createAccounts(db).createReset(value.trim().toLowerCase());
  if (code) console.log(`Lien valable une heure :\n${PUBLIC_URL.replace(/\/+$/, '')}/#/compte/nouveau?code=${code}`);
  else {
    console.error('Aucun compte avec cette adresse.');
    process.exitCode = 1;
  }
} else {
  console.error('Usage : node server/admin.ts sauvegarde | mot-de-passe adresse@exemple.fr');
  process.exitCode = 1;
}
db.close();
