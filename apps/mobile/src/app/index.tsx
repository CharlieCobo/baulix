import { THEMES } from '@baulix/core/theme'
import { router } from 'expo-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Linking, Modal, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Button, LanguageSwitcher, Panel, Screen, Segmented, Txt } from '@/components/ui'
import { fontFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/ThemeProvider'
import { TOOLS, WEB_URL } from '@/tools'

type Section = 'games' | 'tools'

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

export default function Home() {
  const { t } = useTranslation()
  const { palette } = useTheme()
  const [section, setSection] = useState<Section>('tools')
  const [query, setQuery] = useState('')
  const [themeOpen, setThemeOpen] = useState(false)

  const tools = TOOLS.filter((tool) => normalize(t('meta.title', { ns: tool.id })).includes(normalize(query)))

  const header = (
    <View style={[styles.top, { backgroundColor: palette.bg }]}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Txt weight="bold" size={30} style={{ letterSpacing: -1 }}>
            {t('home.title')}
          </Txt>
          <Txt muted size={14}>
            {t('home.subtitle')}
          </Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('theme.label')}
          onPress={() => setThemeOpen(true)}
          style={[styles.iconBtn, { backgroundColor: palette.panel, borderRadius: palette.radius.md }]}
        >
          <View style={[styles.dot, { backgroundColor: palette.x }]} />
          <View style={[styles.dot, { backgroundColor: palette.o, marginLeft: -4 }]} />
        </Pressable>
        <LanguageSwitcher />
      </View>
      <Segmented<Section>
        label={t('home.tabs.label')}
        value={section}
        onChange={setSection}
        options={[
          { value: 'games', label: t('home.tabs.games') },
          { value: 'tools', label: t('home.tabs.tools') },
        ]}
      />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('home.searchPlaceholder')}
        placeholderTextColor={palette.muted}
        accessibilityLabel={t('home.search')}
        style={[styles.search, { backgroundColor: palette.panel, color: palette.text, borderRadius: palette.radius.md, fontFamily: fontFamily(palette.font) }]}
      />
    </View>
  )

  return (
    <Screen header={header}>
      {section === 'games' ? (
        <Panel>
          <Txt muted style={{ lineHeight: 21 }}>
            {t('gamesSoon', { ns: 'mobile' })}
          </Txt>
          <Button kind="primary" label={t('openWeb', { ns: 'mobile' })} onPress={() => void Linking.openURL(WEB_URL)} />
        </Panel>
      ) : tools.length === 0 ? (
        <Txt muted style={{ textAlign: 'center' }}>
          {t('home.noResultsTools', { query: query.trim() })}
        </Txt>
      ) : (
        tools.map((tool) => {
          const available = tool.href !== null
          return (
            <Pressable
              key={tool.id}
              accessibilityRole="button"
              accessibilityState={{ disabled: !available }}
              disabled={!available}
              onPress={() => tool.href && router.push(tool.href)}
              style={({ pressed }) => [
                styles.card,
                { backgroundColor: palette.panel, borderRadius: palette.radius.lg, borderColor: pressed ? tool.accent : 'transparent', opacity: available ? 1 : 0.55 },
              ]}
            >
              <View style={[styles.thumb, { backgroundColor: palette.cell, borderRadius: palette.radius.md }]}>
                <Txt size={32}>{tool.emoji}</Txt>
              </View>
              <View style={{ flex: 1, gap: 3 }}>
                <Txt weight="bold" size={17}>
                  {t('meta.title', { ns: tool.id })}
                </Txt>
                <Txt muted size={13} style={{ lineHeight: 18 }}>
                  {t('meta.description', { ns: tool.id })}
                </Txt>
                {!available && (
                  <View style={[styles.chip, { backgroundColor: palette.cell }]}>
                    <Txt weight="semibold" size={11} muted>
                      {t('soon', { ns: 'mobile' })}
                    </Txt>
                  </View>
                )}
              </View>
            </Pressable>
          )
        })
      )}

      <Modal visible={themeOpen} transparent animationType="fade" onRequestClose={() => setThemeOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setThemeOpen(false)} accessibilityLabel={t('close', { ns: 'mobile' })}>
          <ThemeSheet onPick={() => setThemeOpen(false)} />
        </Pressable>
      </Modal>
    </Screen>
  )
}

function ThemeSheet({ onPick }: { onPick: () => void }) {
  const { t } = useTranslation()
  const { id, palette, setTheme } = useTheme()
  return (
    <Pressable style={[styles.sheet, { backgroundColor: palette.panel, borderRadius: palette.radius.lg }]} onPress={(e) => e.stopPropagation()}>
      <Txt weight="bold" size={18}>
        {t('theme', { ns: 'mobile' })}
      </Txt>
      <View style={styles.themeGrid}>
        {THEMES.map((theme) => (
          <Pressable
            key={theme.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: id === theme.id }}
            onPress={() => {
              setTheme(theme.id)
              onPick()
            }}
            style={[styles.themeOption, { borderColor: id === theme.id ? palette.text : 'transparent', borderRadius: palette.radius.md }]}
          >
            <View style={[styles.swatch, { backgroundColor: theme.panel, borderTopColor: theme.bg }]}>
              <View style={[styles.swatchDot, { backgroundColor: theme.x }]} />
              <View style={[styles.swatchDot, { backgroundColor: theme.o }]} />
            </View>
            <Txt weight="semibold" size={13}>
              {t(`theme.names.${theme.id}`)}
            </Txt>
          </Pressable>
        ))}
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  top: { gap: 12, paddingBottom: 10 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  iconBtn: { width: 40, height: 36, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  dot: { width: 13, height: 13, borderRadius: 7 },
  search: { paddingHorizontal: 14, paddingVertical: 11, fontSize: 15 },
  card: { flexDirection: 'row', gap: 14, alignItems: 'center', padding: 14, borderWidth: 2 },
  thumb: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  chip: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginTop: 4 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  sheet: { padding: 16, gap: 12 },
  themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  themeOption: { width: '47%', padding: 6, gap: 6, borderWidth: 2 },
  swatch: { height: 44, borderRadius: 8, borderTopWidth: 13, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  swatchDot: { width: 14, height: 14, borderRadius: 7 },
})
