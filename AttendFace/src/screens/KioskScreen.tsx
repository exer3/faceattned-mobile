import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import { detectFaces } from 'react-native-vision-camera-face-detector';

import { Button, Card, Screen } from '@/components/ui';
import { MATCH_THRESHOLD } from '@/constants';
import { listStudents, setAttendanceStatus } from '@/db/database';
import {
  embed,
  getMode,
  initFaceEmbedder,
  simulateProbeEmbedding,
} from '@/model/faceEmbedder';
import { largestFace } from '@/model/faceUtils';
import { bestMatch } from '@/model/matcher';
import { toFileUri } from '@/media/photoStore';
import type { RootScreenProps } from '@/navigation/types';
import { theme } from '@/theme';
import type { Student } from '@/types';

type Banner = { kind: 'ok' | 'fail' | 'idle'; text: string };

/**
 * Kiosk check-in: one student faces the camera and taps "Check in". We capture a
 * still photo, detect the largest face, recognise it and mark the student present.
 *
 * NOTE: this uses the plain VisionCamera + still-image detector (same path as
 * Class Scan / Enroll). We deliberately do NOT use the face-detector's live
 * `<Camera>` wrapper — it calls `useSkiaFrameProcessor` unconditionally, which
 * hard-requires @shopify/react-native-skia and crashes on mount when it isn't
 * installed.
 */
export default function KioskScreen({ navigation, route }: RootScreenProps<'Kiosk'>) {
  const { classId, sessionId } = route.params;
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const camera = useRef<Camera>(null);

  const [students, setStudents] = useState<Student[]>([]);
  const [checkedIn, setCheckedIn] = useState<Set<number>>(new Set());
  const [banner, setBanner] = useState<Banner>({ kind: 'idle', text: 'Look at the camera' });
  const [busy, setBusy] = useState(false);
  const [demo, setDemo] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: 'Kiosk check-in' });
    if (!hasPermission) requestPermission();
    initFaceEmbedder().then(() => setDemo(getMode() === 'mock'));
  }, [hasPermission, requestPermission, navigation]);

  useFocusEffect(
    useCallback(() => {
      listStudents(classId).then(setStudents);
    }, [classId]),
  );

  const checkIn = async () => {
    if (!camera.current || busy) return;
    setBusy(true);
    try {
      if (students.length === 0) {
        setBanner({ kind: 'fail', text: 'No students enrolled in this class' });
        return;
      }

      const photo = await camera.current.takePhoto();
      const uri = toFileUri(photo.path);
      const faces = await detectFaces({ image: uri });
      const face = largestFace(faces);
      if (!face) {
        setBanner({ kind: 'fail', text: 'No face detected — look at the camera' });
        return;
      }

      const probe =
        getMode() === 'mock'
          ? simulateProbeEmbedding(students)
          : await embed({ uri, bounds: face.bounds });
      const { result, matched } = bestMatch(probe, students, MATCH_THRESHOLD);

      if (matched && result) {
        await setAttendanceStatus(sessionId, result.student.id, 'present');
        setCheckedIn((prev) => new Set(prev).add(result.student.id));
        setBanner({ kind: 'ok', text: `${result.student.fullName} — Checked in ✓` });
      } else {
        setBanner({ kind: 'fail', text: 'Not recognized — try again' });
      }
    } catch (err) {
      setBanner({ kind: 'fail', text: String(err) });
    } finally {
      setBusy(false);
    }
  };

  if (!hasPermission || !device) {
    return (
      <Screen>
        <Card>
          <Text style={styles.permText}>
            {hasPermission ? 'No front camera available.' : 'Camera permission is required.'}
          </Text>
          {!hasPermission ? (
            <Button title="Grant camera access" onPress={requestPermission} />
          ) : null}
        </Card>
      </Screen>
    );
  }

  const bannerColor =
    banner.kind === 'ok'
      ? theme.colors.success
      : banner.kind === 'fail'
        ? theme.colors.danger
        : 'rgba(0,0,0,0.55)';

  return (
    <View style={styles.container}>
      <Camera
        ref={camera}
        style={StyleSheet.absoluteFill}
        device={device}
        isActive
        photo
      />

      <View style={styles.topBar} pointerEvents="none">
        {demo ? <Text style={styles.demoTag}>DEMO MODE — recognition simulated</Text> : null}
        <Text style={styles.count}>
          Checked in: {checkedIn.size} / {students.length}
        </Text>
      </View>

      <View style={styles.bottom}>
        <View style={[styles.banner, { backgroundColor: bannerColor }]}>
          {busy ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.bannerText}>{banner.text}</Text>
          )}
        </View>
        <Button title="Check in" onPress={checkIn} loading={busy} />
        <Button
          title="Finish & view results"
          variant="secondary"
          onPress={() => navigation.replace('SessionResults', { sessionId })}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  topBar: { position: 'absolute', top: 56, left: 16, right: 16, alignItems: 'center', gap: 8 },
  demoTag: {
    color: '#fff',
    backgroundColor: theme.colors.warning,
    fontWeight: '800',
    fontSize: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
  count: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 16,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    overflow: 'hidden',
  },
  bottom: { position: 'absolute', bottom: 40, left: 16, right: 16, gap: 12 },
  banner: { borderRadius: theme.radius, paddingVertical: 18, alignItems: 'center' },
  bannerText: { color: '#fff', fontSize: 20, fontWeight: '800' },
  permText: { color: theme.colors.text, marginBottom: theme.spacing(2), fontSize: 16 },
});
