import { CormorantGaramond_600SemiBold } from "@expo-google-fonts/cormorant-garamond";
import { DMMono_400Regular } from "@expo-google-fonts/dm-mono";
import { DMSans_400Regular, DMSans_500Medium, DMSans_700Bold } from "@expo-google-fonts/dm-sans";
import { PortalHost } from "@rn-primitives/portal";
import { BottomSheetProvider } from "@swmansion/react-native-bottom-sheet";
import { useFonts } from "expo-font";
import { NavigationBar } from "expo-navigation-bar";
import { Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import * as SystemUI from "expo-system-ui";
import { useEffect, useState } from "react";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { DatabaseProvider } from "@/features/database/react";
import { createExpoImagePicker, createExpoImageStore } from "@/features/images/expo";
import { ImagePickerProvider, ImageStoreProvider } from "@/features/images/react";
import { VOICE_FEATURE_MANIFEST } from "@/features/pipeline";
import {
  createExpoVoiceFeatureBenchmark,
  createExpoVoiceFeatureExtractor,
} from "@/features/pipeline/expo";
import {
  VoiceFeatureBenchmarkProvider,
  VoiceFeatureExtractorProvider,
} from "@/features/pipeline/react";
import { ThemeChoiceProvider, useAppTheme } from "@/features/settings/react";
import {
  createExpoCorpusWriter,
  createExpoVoiceDelivery,
  createWhisperSpeechEngine,
} from "@/features/speech/expo";
import { SpeechProvider } from "@/features/speech/react";
import { DETAIL_ARRIVAL } from "@/shared/lib/motion";
import { NAV_THEME } from "@/shared/lib/theme";
import "../global.css";

SplashScreen.preventAutoHideAsync().catch(() => {
  // Fast-refresh reloads can race the splash; keeping it visible is best-effort.
});

/**
 * The navigation chrome and the status bar follow the app's resolved scheme,
 * so no screen is half one mode and half the other.
 */
function AppNavigator() {
  const { scheme } = useAppTheme();
  const background = NAV_THEME[scheme].colors.background;

  // The window behind the React tree is what shows through the system bars
  // and during navigation transitions; it has to be the paper of the chosen
  // scheme, not the one the app launched under.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(background).catch(() => {});
  }, [background]);

  return (
    <ThemeProvider value={NAV_THEME[scheme]}>
      <StatusBar style={scheme === "dark" ? "light" : "dark"} />
      {/* The bar is named for its buttons: light buttons over dark paper. */}
      <NavigationBar style={scheme === "dark" ? "light" : "dark"} />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="designs/new" />
        <Stack.Screen name="designs/[id]/index" options={DETAIL_ARRIVAL.screen} />
        <Stack.Screen name="designs/[id]/edit" />
        <Stack.Screen name="designs/[id]/history" />
        <Stack.Screen name="taxonomy" />
        <Stack.Screen name="trash" />
        <Stack.Screen name="voice-feature" />
      </Stack>
      <PortalHost />
    </ThemeProvider>
  );
}

export default function RootLayout() {
  const [imageStore] = useState(createExpoImageStore);
  const [imagePicker] = useState(createExpoImagePicker);
  const [speech] = useState(() => ({
    engine: createWhisperSpeechEngine(),
    delivery: createExpoVoiceDelivery(VOICE_FEATURE_MANIFEST),
    corpus: createExpoCorpusWriter(),
  }));
  const [voiceFeature] = useState(() => ({
    benchmark: createExpoVoiceFeatureBenchmark(),
    extractor: createExpoVoiceFeatureExtractor(),
  }));

  // The ledger's three voices: Cormorant Garamond titles, DM Sans text, DM Mono data.
  const [fontsLoaded, fontError] = useFonts([
    {
      fontFamily: "DM Sans",
      fontDefinitions: [
        { path: DMSans_400Regular, weight: 400 },
        { path: DMSans_500Medium, weight: 500 },
        { path: DMSans_700Bold, weight: 700 },
      ],
    },
    {
      fontFamily: "Cormorant Garamond",
      fontDefinitions: [{ path: CormorantGaramond_600SemiBold, weight: 600 }],
    },
    {
      fontFamily: "DM Mono",
      fontDefinitions: [{ path: DMMono_400Regular, weight: 400 }],
    },
  ]);

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <VoiceFeatureBenchmarkProvider benchmark={voiceFeature.benchmark}>
      <VoiceFeatureExtractorProvider extractor={voiceFeature.extractor}>
        <SpeechProvider speech={speech}>
          <DatabaseProvider>
            <ThemeChoiceProvider>
              <ImageStoreProvider store={imageStore}>
                <ImagePickerProvider picker={imagePicker}>
                  <KeyboardProvider>
                    <BottomSheetProvider>
                      <AppNavigator />
                    </BottomSheetProvider>
                  </KeyboardProvider>
                </ImagePickerProvider>
              </ImageStoreProvider>
            </ThemeChoiceProvider>
          </DatabaseProvider>
        </SpeechProvider>
      </VoiceFeatureExtractorProvider>
    </VoiceFeatureBenchmarkProvider>
  );
}
