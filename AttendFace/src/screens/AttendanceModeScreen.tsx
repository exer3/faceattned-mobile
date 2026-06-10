import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button, Card, Screen } from '@/components/ui';
import { startSession } from '@/db/database';
import { getMode, initFaceEmbedder } from '@/model/faceEmbedder';
import type { RootScreenProps } from '@/navigation/types';
import { theme } from '@/theme';

export default function AttendanceModeScreen({
  navigation,
  route,
}: RootScreenProps<'AttendanceMode'>) {
  const { classId } = route.params;
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    initFaceEmbedder().then(() => setDemo(getMode() === 'mock'));
  }, []);

  const begin = async (mode: 'Kiosk' | 'ClassScan') => {
    if (busy) return;
    setBusy(true);
    try {
      const session = await startSession(classId);
      navigation.replace(mode, { classId, sessionId: session.id });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      {demo ? (
        <Card style={styles.demo}>
          <Text style={styles.demoTitle}>⚠️ DEMO MODE</Text>
          <Text style={styles.demoBody}>
            No face-recognition model is installed, so recognition is simulated to
            demonstrate the flow. Add a model (see README) for real recognition.
          </Text>
        </Card>
      ) : null}

      <Card style={styles.modeCard}>
        <Text style={styles.modeTitle}>Kiosk mode</Text>
        <Text style={styles.modeDesc}>
          One student at a time faces the camera. The app recognizes them and auto-marks
          them present. Best accuracy.
        </Text>
        <Button title="Start Kiosk" onPress={() => begin('Kiosk')} loading={busy} />
      </Card>

      <View style={{ height: theme.spacing(2) }} />

      <Card style={styles.modeCard}>
        <Text style={styles.modeTitle}>Class scan mode</Text>
        <Text style={styles.modeDesc}>
          Take one wide photo of the room. Every detected face is matched at once.
          Faster, but less accurate (small/angled/occluded faces may be missed).
        </Text>
        <Button
          title="Start Class Scan"
          variant="secondary"
          onPress={() => begin('ClassScan')}
          loading={busy}
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  demo: {
    backgroundColor: '#3a2e12',
    borderColor: theme.colors.warning,
    marginBottom: theme.spacing(2),
  },
  demoTitle: { color: theme.colors.warning, fontWeight: '800', marginBottom: 4 },
  demoBody: { color: theme.colors.text, lineHeight: 20 },
  modeCard: { gap: theme.spacing(1.5) },
  modeTitle: { color: theme.colors.text, fontSize: 20, fontWeight: '800' },
  modeDesc: { color: theme.colors.textMuted, lineHeight: 20 },
});
