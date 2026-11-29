import { STANDARD_DICE, compactFormula, parseFormula, roll, rollDie, withAdvantage, type Advantage, type RollResult } from '@baulix/core/dice'
import { addDie, addModifier, hasSingleD20, modifierOf } from '@baulix/core/tools/dice'
import * as Haptics from 'expo-haptics'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Animated, Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Button, Panel, Screen, Segmented, ToolHeader, Txt } from '@/components/ui'
import { useStoredState } from '@/lib/storage'
import { fontFamily } from '@/theme/fonts'
import { useTheme } from '@/theme/ThemeProvider'

const ROLL_MS = 480
const HISTORY_LIMIT = 30
const DIE_COLORS: Record<number, string> = { 4: '#b8e04a', 6: '#4cc9f0', 8: '#a35cf0', 10: '#ff8a5b', 12: '#5ee6b8', 20: '#ff5d8f', 100: '#f7b538' }

interface Entry {
  at: number
  formula: string
  total: number
  crit: RollResult['critical']
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0')

export default function DiceScreen() {
  const { t, i18n } = useTranslation('dice')
  const { palette } = useTheme()
  const [formula, setFormula] = useStoredState('dice:formula', '1d20')
  const [history, setHistory] = useStoredState<Entry[]>('dice:history', [])
  const [favorites, setFavorites] = useStoredState<string[]>('dice:favorites', [])
  const [mode, setMode] = useState<Advantage>('normal')
  const [custom, setCustom] = useState('7')
  const [result, setResult] = useState<RollResult | null>(null)
  const [flicker, setFlicker] = useState<number[] | null>(null)
  const pop = useRef(new Animated.Value(1)).current
  const timers = useRef<{ interval?: ReturnType<typeof setInterval>; timeout?: ReturnType<typeof setTimeout> }>({})

  useEffect(() => {
    const ref = timers
    return () => {
      clearInterval(ref.current.interval)
      clearTimeout(ref.current.timeout)
    }
  }, [])

  const parsed = parseFormula(formula)
  const canAdvantage = hasSingleD20(formula)

  const doRoll = (text: string) => {
    const base = parseFormula(text)
    if (!base) return
    const f = hasSingleD20(text) ? withAdvantage(base, mode) : base
    const r = roll(f)
    clearInterval(timers.current.interval)
    clearTimeout(timers.current.timeout)
    const sides = f.terms.flatMap((term) => Array.from({ length: Math.min(term.count, 12) }, () => term.sides)).slice(0, 16)
    const spin = () => setFlicker(sides.map((s) => rollDie(s)))
    spin()
    timers.current.interval = setInterval(spin, 70)
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    timers.current.timeout = setTimeout(() => {
      clearInterval(timers.current.interval)
      setFlicker(null)
      setResult(r)
      setHistory((h) => [{ at: Date.now(), formula: compactFormula(f), total: r.total, crit: r.critical }, ...h].slice(0, HISTORY_LIMIT))
      pop.setValue(0.5)
      Animated.spring(pop, { toValue: 1, friction: 4, tension: 120, useNativeDriver: true }).start()
      if (r.critical === 'success') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      else if (r.critical === 'failure') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      else void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    }, ROLL_MS)
  }

  const customSides = Math.floor(Number(custom))
  const customOk = customSides >= 2 && customSides <= 1000
  const isFavorite = parsed ? favorites.includes(compactFormula(parsed)) : false
  const critColor = result?.critical === 'success' ? '#f7b538' : result?.critical === 'failure' ? palette.x : 'transparent'
  const time = (ms: number) => new Date(ms).toLocaleTimeString(i18n.resolvedLanguage, { hour: '2-digit', minute: '2-digit' })

  return (
    <Screen header={<ToolHeader title={t('meta.title')} />}>
      {/* Resultado */}
      <Panel style={[styles.result, { borderColor: critColor }]}>
        {flicker ? (
          <>
            <Txt muted weight="semibold" size={13}>
              {t('rolling')}
            </Txt>
            <View style={styles.chips}>
              {flicker.map((v, i) => (
                <View key={i} style={[styles.chip, { backgroundColor: palette.cell, borderRadius: palette.radius.sm, transform: [{ rotate: i % 2 ? '8deg' : '-8deg' }] }]}>
                  <Txt weight="bold">{v}</Txt>
                </View>
              ))}
            </View>
          </>
        ) : result ? (
          <>
            <Txt muted weight="semibold" size={13}>
              {compactFormula(result.formula).replace(/([+-])/g, ' $1 ')}
            </Txt>
            <Animated.View style={{ transform: [{ scale: pop }] }}>
              <Txt weight="bold" size={56} style={{ lineHeight: 62 }}>
                {result.total}
              </Txt>
            </Animated.View>
            {result.critical && (
              <Txt weight="bold" style={{ color: critColor }}>
                {t(`crit.${result.critical}`)}
              </Txt>
            )}
            <View style={styles.chips}>
              {result.terms.flatMap((term, ti) =>
                term.rolls.map((v, i) => (
                  <View
                    key={`${ti}-${i}`}
                    style={[styles.chip, { backgroundColor: term.term.sign < 0 ? `${palette.x}44` : palette.cell, borderRadius: palette.radius.sm, opacity: term.kept[i] ? 1 : 0.35 }]}
                  >
                    <Txt weight="bold" style={{ textDecorationLine: term.kept[i] ? 'none' : 'line-through' }}>
                      {v}
                    </Txt>
                    <Txt muted size={10}>
                      d{term.term.sides}
                    </Txt>
                  </View>
                )),
              )}
              {result.formula.modifier !== 0 && (
                <View style={[styles.chip, { backgroundColor: `${palette.o}44`, borderRadius: palette.radius.sm, justifyContent: 'center' }]}>
                  <Txt weight="bold">{signed(result.formula.modifier)}</Txt>
                </View>
              )}
            </View>
          </>
        ) : (
          <Txt muted weight="semibold" size={13}>
            {t('total')}
          </Txt>
        )}
      </Panel>

      {/* Fórmula */}
      <View style={styles.row}>
        <TextInput
          value={formula}
          onChangeText={setFormula}
          onSubmitEditing={() => doRoll(formula)}
          placeholder={t('formula.placeholder')}
          placeholderTextColor={palette.muted}
          accessibilityLabel={t('formula.label')}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.formula, { backgroundColor: palette.panel, color: palette.text, borderRadius: palette.radius.md, fontFamily: fontFamily(palette.font, 'bold') }]}
        />
        <Button label="✕" accessibilityLabel={t('formula.clear')} onPress={() => setFormula('')} style={styles.square} />
        <Button
          label="★"
          accessibilityLabel={t('favorites.save')}
          disabled={!parsed}
          textStyle={{ color: isFavorite ? '#f7b538' : palette.muted }}
          onPress={() => parsed && !isFavorite && setFavorites([compactFormula(parsed), ...favorites].slice(0, 12))}
          style={styles.square}
        />
      </View>
      <Txt size={12} style={{ color: formula.trim() !== '' && !parsed ? palette.x : palette.muted, marginTop: -6 }}>
        {formula.trim() !== '' && !parsed ? t('formula.invalid') : t('formula.help')}
      </Txt>

      {/* Dados */}
      <View style={styles.grid} accessibilityLabel={t('dice.label')}>
        {STANDARD_DICE.map((sides) => (
          <Pressable
            key={sides}
            accessibilityRole="button"
            accessibilityLabel={t('dice.add', { n: sides })}
            onPress={() => {
              setFormula(addDie(formula, sides))
              void Haptics.selectionAsync()
            }}
            style={({ pressed }) => [
              styles.die,
              { backgroundColor: palette.panel, borderRadius: palette.radius.md, borderBottomColor: DIE_COLORS[sides], transform: [{ scale: pressed ? 0.94 : 1 }] },
            ]}
          >
            <Txt weight="bold" size={17}>
              d{sides}
            </Txt>
          </Pressable>
        ))}
        <View style={[styles.die, styles.custom, { backgroundColor: palette.panel, borderRadius: palette.radius.md, borderBottomColor: palette.cell }]}>
          <Txt weight="bold">d</Txt>
          <TextInput
            value={custom}
            onChangeText={(v) => setCustom(v.replace(/\D/g, '').slice(0, 4))}
            keyboardType="number-pad"
            accessibilityLabel={t('dice.custom')}
            style={[styles.customInput, { backgroundColor: palette.bg, color: palette.text, fontFamily: fontFamily(palette.font, 'bold') }]}
          />
          <Pressable accessibilityRole="button" accessibilityLabel={t('dice.customAdd')} disabled={!customOk} onPress={() => setFormula(addDie(formula, customSides))} style={[styles.customAdd, { backgroundColor: palette.cell, opacity: customOk ? 1 : 0.35 }]}>
            <Txt weight="bold">+</Txt>
          </Pressable>
        </View>
      </View>

      {/* Modificador y ventaja */}
      <View style={styles.stepper}>
        <Txt muted weight="semibold">
          {t('modifier.label')}
        </Txt>
        <Pressable accessibilityRole="button" accessibilityLabel={t('modifier.less')} onPress={() => setFormula(addModifier(formula, -1))} style={[styles.round, { backgroundColor: palette.panel }]}>
          <Txt size={20}>−</Txt>
        </Pressable>
        <Txt weight="bold" size={18} style={{ minWidth: 34, textAlign: 'center' }}>
          {signed(modifierOf(formula))}
        </Txt>
        <Pressable accessibilityRole="button" accessibilityLabel={t('modifier.more')} onPress={() => setFormula(addModifier(formula, 1))} style={[styles.round, { backgroundColor: palette.panel }]}>
          <Txt size={20}>+</Txt>
        </Pressable>
      </View>
      <Segmented<Advantage>
        label={t('advantage.label')}
        value={mode}
        onChange={setMode}
        disabled={!canAdvantage}
        options={(['normal', 'advantage', 'disadvantage'] as const).map((m) => ({ value: m, label: t(`advantage.${m}`) }))}
      />

      <Button kind="primary" label={`🎲 ${t('roll')}`} disabled={!parsed || flicker !== null} onPress={() => doRoll(formula)} style={{ paddingVertical: 15 }} />

      {/* Favoritas */}
      <Panel>
        <Txt muted weight="semibold" size={12} style={styles.caps}>
          {t('favorites.title')}
        </Txt>
        {favorites.length === 0 ? (
          <Txt muted size={13}>
            {t('favorites.empty')}
          </Txt>
        ) : (
          <View style={styles.favs}>
            {favorites.map((f) => (
              <View key={f} style={[styles.fav, { backgroundColor: palette.cell }]}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setFormula(f)
                    doRoll(f)
                  }}
                  style={{ paddingVertical: 8, paddingLeft: 12, paddingRight: 4 }}
                >
                  <Txt weight="bold">{f}</Txt>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel={t('favorites.remove', { f })} onPress={() => setFavorites(favorites.filter((x) => x !== f))} style={{ padding: 8, paddingLeft: 6 }}>
                  <Txt muted>✕</Txt>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </Panel>

      {/* Historial */}
      <Panel>
        <View style={[styles.row, { justifyContent: 'space-between' }]}>
          <Txt muted weight="semibold" size={12} style={styles.caps}>
            {t('history.title')}
          </Txt>
          {history.length > 0 && (
            <Pressable accessibilityRole="button" onPress={() => setHistory([])}>
              <Txt muted size={12} style={{ textDecorationLine: 'underline' }}>
                {t('history.clear')}
              </Txt>
            </Pressable>
          )}
        </View>
        {history.length === 0 ? (
          <Txt muted size={13}>
            {t('history.empty')}
          </Txt>
        ) : (
          history.map((h) => (
            <Pressable key={h.at} accessibilityRole="button" accessibilityLabel={t('history.again', { f: h.formula })} onPress={() => doRoll(h.formula)} style={[styles.histRow, { borderBottomColor: palette.cell }]}>
              <Txt weight="semibold" style={{ flex: 1 }}>
                {h.formula}
              </Txt>
              <Txt muted size={12}>
                {time(h.at)}
              </Txt>
              <Txt weight="bold" size={17} style={{ minWidth: 36, textAlign: 'right', color: h.crit === 'success' ? '#f7b538' : h.crit === 'failure' ? palette.x : palette.text }}>
                {h.total}
              </Txt>
            </Pressable>
          ))
        )}
      </Panel>
    </Screen>
  )
}

const styles = StyleSheet.create({
  result: { alignItems: 'center', justifyContent: 'center', minHeight: 170, borderWidth: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
  chip: { minWidth: 38, paddingVertical: 6, paddingHorizontal: 8, alignItems: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  formula: { flex: 1, fontSize: 18, paddingHorizontal: 12, paddingVertical: 10 },
  square: { width: 46, paddingHorizontal: 0 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  die: { width: '23%', flexGrow: 1, aspectRatio: 1.25, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 4 },
  custom: { flexDirection: 'row', gap: 3, paddingHorizontal: 6 },
  customInput: { flex: 1, minWidth: 0, textAlign: 'center', borderRadius: 6, paddingVertical: 4, fontSize: 15 },
  customAdd: { width: 26, height: 26, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  caps: { textTransform: 'uppercase', letterSpacing: 0.5 },
  favs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fav: { flexDirection: 'row', borderRadius: 999, overflow: 'hidden' },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
})
