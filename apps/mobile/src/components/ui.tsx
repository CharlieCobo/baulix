import { LANGUAGES, type Language } from '@baulix/core/i18n'
import { router } from 'expo-router'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView, StyleSheet, Text, View, type StyleProp, type TextProps, type TextStyle, type ViewStyle } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { changeLanguage } from '@/i18n'
import { fontFamily, fontScale, type Weight } from '@/theme/fonts'
import { useTheme } from '@/theme/ThemeProvider'

/** Texto con la fuente y el color del tema. */
export function Txt({ weight = 'regular', muted, size = 15, style, ...rest }: TextProps & { weight?: Weight; muted?: boolean; size?: number }) {
  const { palette } = useTheme()
  return (
    <Text
      {...rest}
      style={[{ fontFamily: fontFamily(palette.font, weight), fontSize: size * fontScale(palette.font), color: muted ? palette.muted : palette.text }, style]}
    />
  )
}

/** Pantalla con fondo del tema, márgenes seguros y scroll. */
export function Screen({ children, scroll = true, header }: { children: ReactNode; scroll?: boolean; header?: ReactNode }) {
  const { palette } = useTheme()
  const insets = useSafeAreaInsets()
  const pad = { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 24, paddingHorizontal: 18 }
  return (
    <View style={{ flex: 1, backgroundColor: palette.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={[pad, { gap: 14 }]} keyboardShouldPersistTaps="handled" stickyHeaderIndices={header ? [0] : undefined}>
          {header}
          {children}
        </ScrollView>
      ) : (
        <View style={[pad, { flex: 1, gap: 12 }]}>
          {header}
          {children}
        </View>
      )}
    </View>
  )
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { palette } = useTheme()
  return <View style={[{ backgroundColor: palette.panel, borderRadius: palette.radius.lg, padding: 14, gap: 8 }, style]}>{children}</View>
}

/** Botón con aspecto de la app: "primary" (relleno) o "ghost" (panel). */
export function Button({
  label,
  onPress,
  kind = 'ghost',
  disabled,
  style,
  textStyle,
  accessibilityLabel,
}: {
  label: string
  onPress: () => void
  kind?: 'primary' | 'ghost'
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  textStyle?: StyleProp<TextStyle>
  accessibilityLabel?: string
}) {
  const { palette } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          backgroundColor: kind === 'primary' ? palette.text : palette.panel,
          borderRadius: palette.radius.md,
          paddingVertical: 12,
          paddingHorizontal: 14,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.45 : pressed ? 0.8 : 1,
          transform: [{ scale: pressed ? 0.97 : 1 }],
        },
        style,
      ]}
    >
      <Txt weight="semibold" style={[{ color: kind === 'primary' ? palette.bg : palette.text }, textStyle]}>
        {label}
      </Txt>
    </Pressable>
  )
}

/** Control segmentado (como los de la web). */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  disabled,
  compact,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
  label: string
  disabled?: boolean
  compact?: boolean
}) {
  const { palette } = useTheme()
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.segmented, { backgroundColor: palette.panel, borderRadius: palette.radius.md, opacity: disabled ? 0.4 : 1 }]}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: active, disabled }}
            disabled={disabled}
            onPress={() => onChange(o.value)}
            style={[styles.segment, { paddingVertical: compact ? 6 : 9, backgroundColor: active ? palette.cell : 'transparent', borderRadius: palette.radius.sm }]}
          >
            <Txt weight="semibold" size={compact ? 12 : 14} muted={!active}>
              {o.label}
            </Txt>
          </Pressable>
        )
      })}
    </View>
  )
}

export function LanguageSwitcher() {
  const { t, i18n } = useTranslation()
  return (
    <View style={{ width: 132 }}>
      <Segmented<Language>
        compact
        label={t('language.label')}
        value={(i18n.resolvedLanguage as Language) ?? 'es'}
        onChange={changeLanguage}
        options={LANGUAGES.map((l) => ({ value: l.code, label: l.short }))}
      />
    </View>
  )
}

/** Cabecera de una herramienta: volver, título e idioma. */
export function ToolHeader({ title }: { title: string }) {
  const { t } = useTranslation()
  const { palette } = useTheme()
  return (
    <View style={[styles.toolHeader, { backgroundColor: palette.bg }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('game.back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        style={[styles.back, { backgroundColor: palette.panel, borderRadius: palette.radius.md }]}
      >
        <Txt size={20}>←</Txt>
      </Pressable>
      <Txt weight="bold" size={20} style={{ flex: 1 }} numberOfLines={1}>
        {title}
      </Txt>
      <LanguageSwitcher />
    </View>
  )
}

const styles = StyleSheet.create({
  segmented: { flexDirection: 'row', padding: 4 },
  segment: { flex: 1, alignItems: 'center' },
  toolHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 6 },
  back: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
})
