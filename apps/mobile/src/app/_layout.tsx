import { useFonts } from 'expo-font'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useState } from 'react'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { initI18n } from '@/i18n'
import { FONT_ASSETS } from '@/theme/fonts'
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider'

void SplashScreen.preventAutoHideAsync()

export default function RootLayout() {
  const [fontsLoaded] = useFonts(FONT_ASSETS)
  const [i18nReady, setI18nReady] = useState(false)

  useEffect(() => {
    void initI18n().then(() => setI18nReady(true))
  }, [])

  const ready = fontsLoaded && i18nReady
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync()
  }, [ready])

  if (!ready) return null

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <Navigator />
      </ThemeProvider>
    </GestureHandlerRootView>
  )
}

function Navigator() {
  const { palette } = useTheme()
  return (
    <>
      <StatusBar style={palette.scheme === 'dark' ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: palette.bg }, animation: 'slide_from_right' }} />
    </>
  )
}
