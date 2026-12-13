import { useConvexAuth } from 'convex/react';
import { ConvexError } from 'convex/values';
import { useRef, useState } from 'react';

export type TranslationLanguage = 'fr' | 'en' | 'de';

/** Same languages, labels and order as the web translate menu. */
export const translationLanguages: { code: TranslationLanguage; label: string; name: string }[] = [
  { code: 'fr', label: 'Français', name: 'français' },
  { code: 'en', label: 'English', name: 'anglais' },
  { code: 'de', label: 'Deutsch', name: 'allemand' },
];

export function translationLanguageName(code: TranslationLanguage) {
  return translationLanguages.find((language) => language.code === code)?.name ?? code;
}

/** Only a cached translation made from the current version of the content is usable. */
export function freshTranslation<T extends { sourceUpdatedAt: number }>(
  translation: T | null | undefined,
  sourceUpdatedAt: number,
): T | null {
  return translation && translation.sourceUpdatedAt === sourceUpdatedAt ? translation : null;
}

export type TranslationError = { kind: 'auth' } | { kind: 'failed'; message: string };

function failureMessage(error: unknown) {
  const data = error instanceof ConvexError ? (error.data as { code?: string; message?: string }) : undefined;
  if (data?.code === 'LIMIT_REACHED') {
    return /already being generated/i.test(data.message ?? '')
      ? 'Cette traduction est déjà en cours. Réessayez dans un instant.'
      : 'Vous avez demandé beaucoup de traductions. Réessayez dans quelques minutes.';
  }
  return 'La traduction a échoué. Réessayez plus tard.';
}

/**
 * On-demand translation of one piece of content, like the web
 * `useManualTranslate`: nothing happens until a language is picked. A cached
 * translation is used when there is one (anyone can read it); creating a new
 * one needs an account, so signed-out users get `{ kind: 'auth' }`.
 *
 * `sourceKey` identifies the content version (id + updatedAt, or null while it
 * loads); the translation is dropped when it changes.
 */
export function useContentTranslation<T>({
  sourceKey,
  translate,
  loadCached,
}: {
  sourceKey: string | null;
  translate: (language: TranslationLanguage) => Promise<T>;
  loadCached: (language: TranslationLanguage) => Promise<T | null>;
}) {
  const { isAuthenticated } = useConvexAuth();
  const [key, setKey] = useState(sourceKey);
  const [result, setResult] = useState<{ language: TranslationLanguage; data: T } | null>(null);
  const [pendingLanguage, setPendingLanguage] = useState<TranslationLanguage | null>(null);
  const [showingOriginal, setShowingOriginal] = useState(false);
  const [error, setError] = useState<TranslationError | null>(null);
  const requestId = useRef(0); // ignores answers to a superseded request

  // The content was edited (or another item loaded): its translation is stale.
  if (key !== sourceKey) {
    setKey(sourceKey);
    setResult(null);
    setPendingLanguage(null);
    setShowingOriginal(false);
    setError(null);
  }

  const select = async (language: TranslationLanguage) => {
    if (result?.language === language) {
      setShowingOriginal(false);
      return;
    }
    const id = ++requestId.current;
    setPendingLanguage(language);
    setError(null);
    try {
      let data = await loadCached(language);
      if (id !== requestId.current) return;
      if (!data) {
        if (!isAuthenticated) {
          setError({ kind: 'auth' });
          return;
        }
        data = await translate(language);
        if (id !== requestId.current) return;
      }
      setResult({ language, data });
      setShowingOriginal(false);
    } catch (caught) {
      if (id === requestId.current) setError({ kind: 'failed', message: failureMessage(caught) });
    } finally {
      if (id === requestId.current) setPendingLanguage(null);
    }
  };

  return {
    /** The translated fields to display, or null to show the original. */
    data: result && !showingOriginal ? result.data : null,
    /** Language of the translation held, even while the original is shown. */
    language: result?.language ?? null,
    pendingLanguage,
    showingOriginal: Boolean(result) && showingOriginal,
    error,
    select: (language: TranslationLanguage) => void select(language),
    showOriginal: () => setShowingOriginal(true),
    showTranslation: () => setShowingOriginal(false),
    dismissError: () => setError(null),
  };
}

export type ContentTranslation<T = unknown> = ReturnType<typeof useContentTranslation<T>>;
