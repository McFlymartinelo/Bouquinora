import { useLocation } from 'react-router';
import { version } from '../../package.json';
import { useAccount } from '../lib/account';
import { askInstall, useInstalled } from '../lib/install';
import { useLibrary } from '../lib/store';
import { useMode, useTheme } from '../theme';
import { Icon } from '../ui/Icon';
import { usePanel } from '../ui/navigation';
import { Button, Sheet } from '../ui/parts';
import { Action, Group, Row } from '../ui/settings';
import { AccountCard } from './Account';
import { lastBackup } from './Backups';
import { MODES, themeInfo, ThemePicture } from './Display';
import { installSteps, Parts } from './Help';

export function Settings() {
  const theme = useTheme();
  const mode = MODES[useMode()];
  const { account } = useAccount();
  const { backupAt } = useLibrary();
  const installed = useInstalled();
  const install = usePanel('installer');
  const message = (useLocation().state as { message?: string } | null)?.message;
  return (
    <main className="page">
      <h1 className="title">Réglages</h1>
      {message && <p role="status" className="notice"><Icon name="lus" />{message}</p>}
      <AccountCard />
      <Group title="Affichage">
        <Row icon="settings" title="Thème" hint={themeInfo(theme).label} to="/reglages/affichage" picture={<ThemePicture theme={theme} />} />
        <Row icon={mode.icon} title="Clair ou sombre" hint={mode.label} to="/reglages/affichage" state={{ mode: true }} />
      </Group>
      <Group title="Mes livres">
        {account && <Row icon="account" title="Mon compte" hint="Mot de passe, déconnexion" to="/compte" />}
        <Row icon="save" title="Mes sauvegardes" hint={lastBackup(backupAt)} to="/reglages/sauvegardes" />
      </Group>
      {!installed && (
        <Group title="Mon téléphone">
          <Action icon="phone" title="Installer Bouquinora" hint="Sur l’écran d’accueil, vos livres sont mieux protégés" onClick={() => askInstall() || install.show()} />
        </Group>
      )}
      <Group title="Aide">
        <Row icon="help" title="Mode d’emploi" hint="Scanner, ranger, noter" to="/reglages/mode-emploi" />
        <Row icon="lock" title="Ce que devient ce que j’écris" to="/confidentialite" />
        <Row icon="info" title="À propos" hint="D’où viennent les couvertures et les résumés" to="/reglages/a-propos" />
      </Group>
      <p className="soft version">Bouquinora, version {version}</p>
      {install.open && !installed && (
        <Sheet title="Installer Bouquinora" onClose={install.hide}>
          <Parts parts={installSteps} />
          <Button onClick={install.hide}>J’ai compris</Button>
        </Sheet>
      )}
    </main>
  );
}
