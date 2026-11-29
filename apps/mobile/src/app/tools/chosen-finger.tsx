import { TEAM_COLORS, clampCount, decide, minFingers, pickColor, type Mode, type Result } from '@baulix/core/tools/chosen-finger'
import * as Haptics from 'expo-haptics'
import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Animated, Easing, Pressable, StyleSheet, View, type GestureResponderEvent } from 'react-native'
import { Screen, Segmented, ToolHeader, Txt } from '@/components/ui'
import { useStoredState } from '@/lib/storage'
import { useTheme } from '@/theme/ThemeProvider'

/** Tiempo con los dedos quietos (sin entrar ni salir nadie) antes del sorteo. */
const ARM_MS = 2600
const SIZE = 104

interface Finger {
  id: number
  x: number
  y: number
  color: string
}

export default function ChosenFingerScreen() {
  const { t } = useTranslation('chosen-finger')
  const { palette } = useTheme()
  const [mode, setMode] = useStoredState<Mode>('chosen:mode', 'one')
  const [storedCount, setCount] = useStoredState('chosen:count', 2)
  const count = clampCount(storedCount)

  const [fingers, setFingers] = useState<Finger[]>([])
  const [result, setResult] = useState<Result | null>(null)
  const [round, setRound] = useState(0)
  const areaRef = useRef<ComponentRef<typeof View>>(null)
  /** Posición de la zona en pantalla, para pasar de coordenadas de página a coordenadas de la zona. */
  const origin = useRef({ x: 0, y: 0 })
  const measure = () => areaRef.current?.measureInWindow((x, y) => (origin.current = { x, y }))
  const fingersRef = useRef(fingers)
  const resultRef = useRef(result)
  useEffect(() => {
    fingersRef.current = fingers
    resultRef.current = result
  })

  const need = minFingers(mode, count)
  const phase = result ? 'done' : fingers.length >= need ? 'arming' : 'waiting'

  // Anillo de cuenta atrás: se cierra sobre cada dedo
  const arm = useRef(new Animated.Value(0)).current
  // Resultado: el elegido crece y su color inunda la pantalla
  const reveal = useRef(new Animated.Value(0)).current

  useEffect(() => {
    if (phase !== 'arming') return
    arm.setValue(0)
    const anim = Animated.timing(arm, { toValue: 1, duration: ARM_MS, easing: Easing.linear, useNativeDriver: true })
    anim.start()
    const timer = setTimeout(() => {
      const ids = fingersRef.current.map((f) => f.id)
      if (ids.length < need) return
      setResult(decide(ids, mode, count))
      reveal.setValue(0)
      Animated.spring(reveal, { toValue: 1, friction: 5, tension: 60, useNativeDriver: true }).start()
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    }, ARM_MS)
    return () => {
      anim.stop()
      clearTimeout(timer)
    }
  }, [phase, round, need, mode, count, arm, reveal])

  // Multitáctil: cada toque trae su identificador. Se usan pageX/pageY menos la
  // posición de la zona (locationX/Y no es fiable con varios toques a la vez).
  const at = (touch: { pageX: number; pageY: number }) => ({ x: touch.pageX - origin.current.x, y: touch.pageY - origin.current.y })

  const onStart = (e: GestureResponderEvent) => {
    if (resultRef.current) return
    if (!fingersRef.current.length) measure()
    const added: Finger[] = []
    const used = fingersRef.current.map((f) => f.color)
    for (const touch of e.nativeEvent.changedTouches) {
      const id = Number(touch.identifier)
      if (fingersRef.current.some((f) => f.id === id)) continue
      const color = pickColor([...used, ...added.map((f) => f.color)])
      added.push({ id, ...at(touch), color })
    }
    if (!added.length) return
    setFingers((list) => [...list, ...added])
    setRound((r) => r + 1)
    void Haptics.selectionAsync()
  }

  const onMove = (e: GestureResponderEvent) => {
    const moves = new Map<number, { x: number; y: number }>()
    for (const touch of e.nativeEvent.changedTouches) moves.set(Number(touch.identifier), at(touch))
    setFingers((list) => list.map((f) => (moves.has(f.id) ? { ...f, ...moves.get(f.id)! } : f)))
  }

  const onEnd = (e: GestureResponderEvent) => {
    const gone = new Set(Array.from(e.nativeEvent.changedTouches, (touch) => Number(touch.identifier)))
    const left = fingersRef.current.filter((f) => !gone.has(f.id))
    if (left.length === fingersRef.current.length) return
    setFingers(left)
    if (!resultRef.current) setRound((r) => r + 1)
    else if (left.length === 0) setResult(null)
  }

  const winners = result?.kind === 'winners' ? result.winners : []
  const flood = mode === 'one' && result?.kind === 'winners' ? fingers.find((f) => f.id === winners[0]) : undefined

  const hint =
    phase === 'done'
      ? t(`hint.${result?.kind === 'teams' ? 'teams' : mode === 'many' ? 'many' : 'one'}`)
      : phase === 'arming'
        ? t('hint.arming')
        : fingers.length === 0
          ? t('hint.empty')
          : t('hint.needMore', { count: need - fingers.length })

  return (
    <Screen scroll={false} header={<ToolHeader title={t('meta.title')} />}>
      <View style={{ gap: 10, opacity: fingers.length ? 0.3 : 1 }} pointerEvents={fingers.length ? 'none' : 'auto'}>
        <Segmented<Mode>
          label={t('modes.label')}
          value={mode}
          onChange={setMode}
          options={(['one', 'many', 'teams'] as const).map((m) => ({ value: m, label: t(`modes.${m}`) }))}
        />
        {mode !== 'one' && (
          <View style={styles.stepper}>
            <Txt muted weight="semibold">
              {t(`count.${mode}`)}
            </Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={t('count.less')} disabled={count <= 2} onPress={() => setCount(count - 1)} style={[styles.round, { backgroundColor: palette.panel, opacity: count <= 2 ? 0.35 : 1 }]}>
              <Txt size={20}>−</Txt>
            </Pressable>
            <Txt weight="bold" size={18}>
              {count}
            </Txt>
            <Pressable accessibilityRole="button" accessibilityLabel={t('count.more')} disabled={count >= 4} onPress={() => setCount(count + 1)} style={[styles.round, { backgroundColor: palette.panel, opacity: count >= 4 ? 0.35 : 1 }]}>
              <Txt size={20}>+</Txt>
            </Pressable>
          </View>
        )}
      </View>

      <View
        ref={areaRef}
        onLayout={measure}
        accessibilityLabel={t('area')}
        style={[styles.area, { backgroundColor: palette.panel, borderRadius: palette.radius.lg }]}
        onTouchStart={onStart}
        onTouchMove={onMove}
        onTouchEnd={onEnd}
        onTouchCancel={onEnd}
      >
        {flood && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.flood,
              { left: flood.x - 20, top: flood.y - 20, backgroundColor: flood.color, transform: [{ scale: reveal.interpolate({ inputRange: [0, 1], outputRange: [0, 45] }) }] },
            ]}
          />
        )}

        <View pointerEvents="none" style={[styles.hint, fingers.length ? styles.hintTop : null]}>
          <Txt weight="bold" size={17} muted={phase !== 'done'} style={{ textAlign: 'center' }}>
            {hint}
          </Txt>
          {phase === 'done' && (
            <Txt muted size={13}>
              {t('hint.again')}
            </Txt>
          )}
        </View>

        {fingers.map((f) => {
          const team = result?.kind === 'teams' ? result.teams[f.id] : undefined
          const chosen = winners.includes(f.id)
          const out = result?.kind === 'winners' && !chosen
          const color = team !== undefined ? TEAM_COLORS[team]! : f.color
          return (
            <Animated.View
              key={f.id}
              pointerEvents="none"
              style={[
                styles.finger,
                {
                  left: f.x - SIZE / 2,
                  top: f.y - SIZE / 2,
                  opacity: out ? 0.15 : 1,
                  transform: [{ scale: chosen ? reveal.interpolate({ inputRange: [0, 1], outputRange: [1, 1.45] }) : out ? 0.7 : 1 }],
                },
              ]}
            >
              {phase === 'arming' && (
                <Animated.View
                  style={[styles.ring, { borderColor: color, opacity: arm.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }), transform: [{ scale: arm.interpolate({ inputRange: [0, 1], outputRange: [1.9, 1] }) }] }]}
                />
              )}
              <View style={[styles.core, { backgroundColor: color, shadowColor: color }, chosen && { borderWidth: 6, borderColor: `${color}66` }]} />
              {team !== undefined && (
                <Txt weight="bold" size={13} style={[styles.label, { color }]}>
                  {t('team', { n: team + 1 })}
                </Txt>
              )}
            </Animated.View>
          )
        })}
      </View>
    </Screen>
  )
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  round: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  area: { flex: 1, overflow: 'hidden', minHeight: 360 },
  hint: { position: 'absolute', left: 0, right: 0, top: '45%', alignItems: 'center', gap: 6, paddingHorizontal: 24 },
  hintTop: { top: 18 },
  finger: { position: 'absolute', width: SIZE, height: SIZE, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 6 },
  core: { width: 66, height: 66, borderRadius: 33, shadowOpacity: 0.6, shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 8 },
  label: { position: 'absolute', top: SIZE },
  flood: { position: 'absolute', width: 40, height: 40, borderRadius: 20, opacity: 0.2 },
})
