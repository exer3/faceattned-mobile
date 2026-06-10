import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import { detectFaces } from 'react-native-vision-camera-face-detector';

import { Button, Card, Screen } from '@/components/ui';
import { MATCH_THRESHOLD } from '@/constants';
import { listStudents, markRemainingAbsent, setAttendanceStatus } from '@/db/database';
import {
  embed,
  getMode,
  initFaceEmbedder,
  simulateProbeEmbedding,
} from '@/model/faceEmbedder';
import { bestMatch } from '@/model/matcher';
import { toFileUri } from '@/media/photoStore';
import type { RootScreenProps } from '@/navigation/types';
import { theme } from '@/theme';
import type { Student } from '@/types';

type CameraPosition = 'back' | 'front';

export default function ClassScanScreen({ navigation, route }: RootScreenProps<'ClassScan'>) {
  const { classId, sessionId } = route.params;
  const { hasPermission, requestPermission } = useCameraPermission();
  const [position, setPosition] = useState<CameraPosition>('back');
  const device = useCameraDevice(position);
  const camera = useRef<Camera>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [busy, setBusy] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [demo, setDemo] = useState(false);
  // Matched students accumulate across every photo you take this session.
  const [matched, setMatched] = useState<{ id: number; name: string }[]>([]);
  const [lastScan, setLastScan] = useState<{ faces: number; matched: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: 'Class scan' });
    if (!hasPermission) requestPermission();
    initFaceEmbedder().then(() => setDemo(getMode() === 'mock'));
  }, [hasPermission, requestPermission, navigation]);

  useFocusEffect(
    useCallback(() => {
      listStudents(classId).then(setStudents);
    }, [classId]),
  );

  const scan = async () => {
    if (!camera.current || busy) return;
    setBusy(true);
    setError(null);
    try {
      const photo = await camera.current.takePhoto();
      const uri = toFileUri(photo.path);
      const faces = await detectFaces({ image: uri });

      const newlyMatched: { id: number; name: string }[] = [];
      for (const face of faces) {
        const probe =
          getMode() === 'mock'
            ? simulateProbeEmbedding(students)
            : await embed({ uri, bounds: face.bounds });
        const { result, matched: ok } = bestMatch(probe, students, MATCH_THRESHOLD);
        if (ok && result) {
          newlyMatched.push({ id: result.student.id, name: result.student.fullName });
        }
      }

      // Persist new matches as present (re-scanning never un-marks anyone).
      await Promise.all(
        newlyMatched.map((m) => setAttendanceStatus(sessionId, m.id, 'present')),
      );

      // Merge into the running set of recognised students (dedupe by id).
      setMatched((prev) => {
        const map = new Map(prev.map((m) => [m.id, m.name]));
        for (const m of newlyMatched) map.set(m.id, m.name);
        return [...map.entries()].map(([id, name]) => ({ id, name }));
      });
      setLastScan({ faces: faces.length, matched: newlyMatched.length });
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const takeAttendance = async () => {
    if (finishing) return;
    setFinishing(true);
    try {
      // Recognised students are present; everyone else is marked absent.
      await markRemainingAbsent(sessionId, matched.map((m) => m.id));
      navigation.replace('SessionResults', { sessionId });
    } catch (err) {
      setError(String(err));
      setFinishing(false);
    }
  };

  if (!hasPermission || !device) {
    return (
      <Screen>
        <Card>
          <Text style={styles.permText}>
            {hasPermission
              ? `No ${position} camera available.`
              : 'Camera permission is required.'}
          </Text>
          {!hasPermission ? (
            <Button title="Grant camera access" onPress={requestPermission} />
          ) : (
            <Button
              title="Flip camera"
              variant="secondary"
              onPress={() => setPosition((p) => (p === 'back' ? 'front' : 'back'))}
            />
          )}
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      {demo ? <Text style={styles.demoTag}>DEMO MODE — recognition simulated</Text> : null}
      <View style={styles.cameraWrap}>
        <Camera
          ref={camera}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive
          photo
        />
        <Pressable
          style={styles.flipBtn}
          onPress={() => setPosition((p) => (p === 'back' ? 'front' : 'back'))}
          disabled={busy}
        >
          <Text style={styles.flipText}>⟲ {position === 'back' ? 'Front' : 'Back'}</Text>
        </Pressable>
        {busy ? (
          <View style={styles.overlay}>
            <ActivityIndicator color="#fff" size="large" />
            <Text style={styles.overlayText}>Detecting & matching…</Text>
          </View>
        ) : null}
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {matched.length > 0 || lastScan ? (
        <Card style={styles.summary}>
          <Text style={styles.summaryTitle}>
            {matched.length} / {students.length} recognised
            {lastScan ? `  ·  last shot: ${lastScan.faces} face${lastScan.faces === 1 ? '' : 's'}` : ''}
          </Text>
          <ScrollView style={{ maxHeight: 160 }}>
            {matched.map((m) => (
              <Text key={m.id} style={styles.matchedName}>
                ✓ {m.name}
              </Text>
            ))}
          </ScrollView>
        </Card>
      ) : (
        <Text style={styles.hint}>
          Frame the class and tap Scan. Take as many shots as you need — recognised
          students accumulate. Anyone never recognised is marked absent.
        </Text>
      )}

      <Button title={lastScan ? 'Scan again' : 'Scan classroom'} onPress={scan} loading={busy} />
      <View style={{ height: theme.spacing(1) }} />
      <Button
        title={`Take attendance (${matched.length} present · ${
          Math.max(students.length - matched.length, 0)
        } absent)`}
        variant="secondary"
        onPress={takeAttendance}
        loading={finishing}
        disabled={busy}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  cameraWrap: {
    aspectRatio: 3 / 4,
    borderRadius: theme.radius,
    overflow: 'hidden',
    backgroundColor: '#000',
    marginBottom: theme.spacing(1.5),
  },
  flipBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.55)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  flipText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.45)',
    gap: 10,
  },
  overlayText: { color: '#fff', fontWeight: '600' },
  demoTag: {
    color: '#fff',
    backgroundColor: theme.colors.warning,
    fontWeight: '800',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
    alignSelf: 'center',
    marginBottom: theme.spacing(1),
  },
  summary: { marginBottom: theme.spacing(1.5) },
  summaryTitle: {
    color: theme.colors.text,
    fontWeight: '800',
    fontSize: 16,
    marginBottom: theme.spacing(1),
  },
  matchedName: { color: theme.colors.success, fontSize: 15, paddingVertical: 2 },
  hint: {
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginBottom: theme.spacing(1.5),
    lineHeight: 20,
  },
  error: { color: theme.colors.danger, marginBottom: theme.spacing(1) },
  permText: { color: theme.colors.text, marginBottom: theme.spacing(2), fontSize: 16 },
});
