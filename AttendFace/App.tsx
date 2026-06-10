import 'react-native-gesture-handler';
import React, { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import RootNavigator from '@/navigation/RootNavigator';
import { getDb } from '@/db/database';
import { initFaceEmbedder } from '@/model/faceEmbedder';

export default function App() {
  useEffect(() => {
    // Warm up the database (runs migrations) and the embedder at startup.
    getDb().catch((e) => console.error('DB init failed', e));
    initFaceEmbedder().catch((e) => console.error('Embedder init failed', e));
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <RootNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
