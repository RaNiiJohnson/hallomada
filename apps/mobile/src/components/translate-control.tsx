import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { BottomSheet } from './bottom-sheet';
import { Button } from './button';
import { Icon } from './icon';
import { ListRow } from './list-row';
import { ThemedText } from './themed-text';
import { Spacing } from '@/constants/theme';
import {
  translationLanguageName,
  translationLanguages,
  type ContentTranslation,
} from '@/hooks/use-content-translation';
import { useTheme } from '@/hooks/use-theme';

/**
 * "Traduire" action of a detail screen, the mobile take on the web translate
 * menu: picks the language in a bottom sheet, then switches between the
 * translation and the original. Pair it with `useContentTranslation`.
 */
export function TranslateControl({
  translation,
  align = 'start',
}: {
  translation: ContentTranslation;
  align?: 'start' | 'center';
}) {
  const theme = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { data, language, pendingLanguage, showingOriginal, error } = translation;
  const justify = align === 'center' ? styles.center : styles.start;

  let control;
  if (pendingLanguage) {
    control = (
      <View style={[styles.row, styles.pending]} accessibilityLiveRegion="polite">
        <ActivityIndicator size="small" color={theme.textSecondary} />
        <ThemedText type="small" themeColor="textSecondary">
          Traduction en {translationLanguageName(pendingLanguage)}…
        </ThemedText>
      </View>
    );
  } else if (data && language) {
    control = (
      <View style={styles.row}>
        <Button
          label={`Traduit en ${translationLanguageName(language)}`}
          icon="language-outline"
          variant="ghost"
          size="sm"
          onPress={() => setOpen(true)}
        />
        <TextLink label="Voir l’original" onPress={translation.showOriginal} />
      </View>
    );
  } else {
    control = (
      <View style={styles.row}>
        <Button label="Traduire" icon="language-outline" variant="ghost" size="sm" onPress={() => setOpen(true)} />
        {showingOriginal ? <TextLink label="Voir la traduction" onPress={translation.showTranslation} /> : null}
      </View>
    );
  }

  return (
    <View style={[styles.container, justify]}>
      {control}

      {error ? (
        <View style={[styles.row, styles.error]}>
          <Icon name="alert-circle-outline" size={16} color={theme.destructive} />
          <ThemedText type="small" style={[styles.errorText, { color: theme.destructive }]}>
            {error.kind === 'auth' ? 'Connectez-vous pour traduire ce contenu.' : error.message}
          </ThemedText>
          {error.kind === 'auth' ? (
            <TextLink
              label="Se connecter"
              onPress={() => {
                translation.dismissError();
                router.navigate('/account');
              }}
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Masquer le message"
              hitSlop={8}
              onPress={translation.dismissError}>
              <Icon name="close" size={16} themeColor="textSecondary" />
            </Pressable>
          )}
        </View>
      ) : null}

      <BottomSheet visible={open} onClose={() => setOpen(false)} title="Traduire">
        <ThemedText type="small" themeColor="textSecondary">
          Choisissez la langue dans laquelle lire ce contenu.
        </ThemedText>
        <View style={styles.options}>
          {translationLanguages.map((option) => {
            const active = Boolean(data) && option.code === language;
            return (
              <ListRow
                key={option.code}
                title={option.label}
                highlighted={active}
                trailing={active ? <Icon name="checkmark" size={18} color={theme.primary} /> : undefined}
                onPress={() => {
                  setOpen(false);
                  translation.select(option.code);
                }}
              />
            );
          })}
          {data ? (
            <ListRow
              title="Voir l’original"
              icon="document-text-outline"
              onPress={() => {
                setOpen(false);
                translation.showOriginal();
              }}
            />
          ) : null}
        </View>
      </BottomSheet>
    </View>
  );
}

function TextLink({ label, onPress }: { label: string; onPress: () => void }) {
  const theme = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={8}
      onPress={onPress}
      style={({ pressed }) => pressed && styles.pressed}>
      <ThemedText type="smallBold" style={{ color: theme.primary }}>
        {label}
      </ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { gap: Spacing.one },
  // The ghost button's padding would indent it from the text it sits under.
  start: { alignItems: 'flex-start', marginLeft: -(Spacing.two + Spacing.one) },
  center: { alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: Spacing.two },
  pending: { minHeight: 36, paddingHorizontal: Spacing.two + Spacing.one, gap: Spacing.two },
  error: { gap: Spacing.two, paddingHorizontal: Spacing.two },
  errorText: { flexShrink: 1 },
  options: { gap: Spacing.two },
  pressed: { opacity: 0.6 },
});
