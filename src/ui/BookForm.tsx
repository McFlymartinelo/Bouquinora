import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type BookInfo, splitList } from '../lib/book';
import { parseIsbn } from '../lib/isbn';
import { shrinkImage } from '../lib/sources';
import { Icon } from './Icon';
import { Button, CoverImage } from './parts';

/** `cover` : undefined si la couverture n'a pas changé, null si elle est retirée. */
export type FormResult = { info: BookInfo; cover: Blob | null | undefined };

export function BookForm({ start, coverUrl, submit, onSubmit }:
  { start: BookInfo; coverUrl: string | null; submit: ReactNode; onSubmit: (result: FormResult) => void }) {
  const [cover, setCover] = useState<Blob | null>();
  const [preview, setPreview] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ title?: string; isbn?: string; pages?: string; photo?: string }>({});
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!cover) return setPreview(null);
    const url = URL.createObjectURL(cover);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [cover]);

  async function takePhoto(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      setCover(await shrinkImage(file));
      setErrors((e) => ({ ...e, photo: undefined }));
    } catch {
      setErrors((e) => ({ ...e, photo: 'Cette photo ne peut pas être ouverte. Essayez-en une autre.' }));
    }
  }
  function send() {
    const data = new FormData(form.current!);
    const text = (name: string) => String(data.get(name) ?? '').trim();
    const isbn = text('isbn') ? parseIsbn(text('isbn')) : null;
    const pages = text('pages') ? Number(text('pages')) : null;
    const found = {
      title: text('title') ? undefined : 'Écrivez le titre du livre.',
      isbn: text('isbn') && !isbn ? 'Ce numéro contient une erreur. Recopiez tous les chiffres sous le code-barres, ou laissez la case vide.' : undefined,
      pages: pages !== null && (!Number.isInteger(pages) || pages < 1 || pages > 100_000) ? 'Écrivez un nombre, par exemple 250.' : undefined,
    };
    setErrors(found);
    const wrong = (['title', 'pages', 'isbn'] as const).find((name) => found[name]);
    if (wrong) return form.current!.querySelector<HTMLInputElement>(`[name=${wrong}]`)!.focus();
    onSubmit({
      info: { title: text('title'), authors: splitList(text('authors')), summary: text('summary'), genres: splitList(text('genres')), pages, isbn },
      cover,
    });
  }
  const field = (name: 'title' | 'pages' | 'isbn') => ({
    name, 'aria-invalid': errors[name] ? true : undefined, 'aria-describedby': errors[name] ? `error-${name}` : undefined,
  });
  const error = (name: 'title' | 'pages' | 'isbn') => errors[name] && <p id={`error-${name}`} className="error">{errors[name]}</p>;
  const shown = cover === undefined ? coverUrl : preview;

  return (
    <form ref={form} className="stack" noValidate autoComplete="off"
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}>
      <fieldset className="photo">
        <legend className="label">Couverture <i>(facultatif)</i></legend>
        {shown && <CoverImage src={shown} title="" authors={[]} />}
        <div className="stack">
          <label className="button alt"><Icon name="camera" /><span>Prendre une photo</span>
            <input type="file" accept="image/*" capture="environment" onChange={(e) => void takePhoto(e.target)} /></label>
          <label className="button alt"><Icon name="photo" /><span>Choisir une image</span>
            <input type="file" accept="image/*" onChange={(e) => void takePhoto(e.target)} /></label>
          {shown && <Button look="text" onClick={() => setCover(null)}>Retirer l’image</Button>}
        </div>
        {errors.photo && <p role="alert" className="error">{errors.photo}</p>}
      </fieldset>
      <div><label className="label" htmlFor="f-title">Titre</label><input id="f-title" defaultValue={start.title} {...field('title')} />{error('title')}</div>
      <div><label className="label" htmlFor="f-authors">Auteur <i>(facultatif)</i></label>
        <input id="f-authors" name="authors" autoCapitalize="words" defaultValue={start.authors.join(', ')} /></div>
      <div><label className="label" htmlFor="f-genres">Genre <i>(facultatif)</i></label>
        <input id="f-genres" name="genres" placeholder="Roman, policier…" defaultValue={start.genres.join(', ')} /></div>
      <div><label className="label" htmlFor="f-pages">Nombre de pages <i>(facultatif)</i></label>
        <input id="f-pages" inputMode="numeric" defaultValue={start.pages ?? ''} {...field('pages')} />{error('pages')}</div>
      <div><label className="label" htmlFor="f-summary">Résumé <i>(facultatif)</i></label>
        <textarea id="f-summary" name="summary" rows={5} defaultValue={start.summary} /></div>
      <div><label className="label" htmlFor="f-isbn">Numéro ISBN <i>(facultatif)</i></label>
        <input id="f-isbn" inputMode="text" defaultValue={start.isbn ?? ''} {...field('isbn')} />{error('isbn')}</div>
      <button type="submit" className="button main"><span>{submit}</span></button>
    </form>
  );
}
