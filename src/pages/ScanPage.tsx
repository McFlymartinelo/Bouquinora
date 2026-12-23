import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import type { CameraProblem, Scan } from '../lib/scanner';
import { Icon, type IconName } from '../ui/Icon';
import { BackBar, Button, ButtonLink, Message } from '../ui/parts';

const PROBLEMS: Record<CameraProblem, { icon: IconName; title: string; text: string }> = {
  denied: {
    icon: 'camera', title: 'La caméra est bloquée',
    text: 'Pour scanner, il faut autoriser l’appareil photo. Touchez « Réessayer » et choisissez « Autoriser ». Si rien ne s’affiche : ouvrez les réglages du téléphone, puis Applications, Chrome, Autorisations, Appareil photo.',
  },
  missing: { icon: 'camera', title: 'Aucune caméra trouvée', text: 'Cet appareil n’a pas de caméra utilisable. Cherchez le livre par son titre.' },
  busy: { icon: 'camera', title: 'La caméra ne répond pas', text: 'Une autre application l’utilise peut-être. Fermez-la, puis réessayez.' },
  insecure: { icon: 'camera', title: 'La caméra ne peut pas s’ouvrir ici', text: 'L’adresse du site doit commencer par https. Cherchez le livre par son titre en attendant.' },
};

export function ScanPage() {
  const navigate = useNavigate();
  const video = useRef<HTMLVideoElement>(null);
  const [scan, setScan] = useState<Scan>();
  const [torch, setTorch] = useState(false);
  const [problem, setProblem] = useState<CameraProblem>();
  const [other, setOther] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [visible, setVisible] = useState(!document.hidden);

  // La caméra s'éteint quand l'application passe en arrière-plan.
  useEffect(() => {
    const update = () => setVisible(!document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  useEffect(() => {
    if (!visible || problem) return;
    let live = true;
    let current: Scan | undefined;
    void (async () => {
      const { startScan, CameraError } = await import('../lib/scanner');
      if (!live) return;
      try {
        current = await startScan(video.current!, (isbn) => {
          navigator.vibrate?.(60);
          // Remplace le scan : le bouton retour revient aux livres, pas à la caméra.
          void navigate(`/ajouter/isbn/${isbn}`, { replace: true });
        }, () => setOther(true));
        if (live) setScan(current);
        else current.stop();
      } catch (error) {
        if (live) setProblem(error instanceof CameraError ? error.problem : 'busy');
      }
    })();
    return () => {
      live = false;
      current?.stop();
      setScan(undefined);
      setTorch(false);
    };
  }, [visible, attempt, problem, navigate]);

  if (problem) {
    const { icon, title, text } = PROBLEMS[problem];
    return (
      <main className="page"><BackBar />
        <Message icon={icon} title={title} actions={<>
          <Button icon="camera" onClick={() => {
            setProblem(undefined);
            setAttempt(attempt + 1);
          }}>Réessayer</Button>
          <ButtonLink to="/ajouter/chercher" replace look="alt" icon="search">Chercher par titre</ButtonLink></>}><p>{text}</p></Message>
      </main>
    );
  }
  return (
    <main className="scan">
      <div className="camera">
        <video ref={video} muted playsInline aria-hidden="true" />
        <div className="camera-text">
          <BackBar />
          <h1 className="title">Scanner un livre</h1>
          <p role="status">{other ? 'Ce code n’est pas celui d’un livre. Cherchez celui qui commence par 978 ou 979.'
            : scan ? 'Placez le code-barres dans le cadre. Il est au dos du livre.' : 'Ouverture de la caméra…'}</p>
        </div>
        <div className="frame" aria-hidden="true"><i /><i /><i /><i /></div>
        <div className="camera-foot">
          {scan?.setTorch && (
            <button type="button" className="button torch" aria-pressed={torch}
              onClick={() => scan.setTorch!(!torch).then(() => setTorch(!torch), console.warn)}>
              <Icon name="torch" /><span>{torch ? 'Éteindre la lampe' : 'Allumer la lampe'}</span>
            </button>
          )}
        </div>
      </div>
      <div className="scan-help">
        <h2 className="section-title">Pas de code-barres ?</h2>
        <p className="soft">Cherchez le livre par son titre ou son auteur.</p>
        <ButtonLink to="/ajouter/chercher" replace icon="search">Chercher un livre</ButtonLink>
      </div>
    </main>
  );
}
