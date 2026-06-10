import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import { detectFaces } from 'react-native-vision-camera-face-detector';

import { Button, Card, Screen } from '@/components/ui';
import { MAX_ENROLL_PHOTOS } from '@/constants';
import { createStudent } from '@/db/database';
import { embed } from '@/model/faceEmbedder';
import { largestFace } from '@/model/faceUtils';
import { saveStudentPhoto, toFileUri } from '@/media/photoStore';
import type { RootScreenProps } from '@/navigation/types';
import { theme } from '@/theme';
import { averageEmbeddings } from '@/utils/cosineSimilarity';

interface Capture {
  uri: string;
  embedding: number[];
}

export default function EnrollStudentScreen({
  navigation,
  route,
}: RootScreenProps<'EnrollStudent'>) {
  const { classId } = route.params;
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');
  const camera = useRef<Camera>(null);

  const [name, setName] = useState('');
  const [captures, setCaptures] = useState<Capture[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigation.setOptions({ title: 'Enroll student' });
    if (!hasPermission) requestPermission();
  }, [hasPermission, requestPermission, navigation]);

  const capture = async () => {
    if (!camera.current || busy || captures.length >= MAX_ENROLL_PHOTOS) return;
    setBusy(true);
    setError(null);
    try {
      const photo = await camera.current.takePhoto();
      const uri = toFileUri(photo.path);
      const faces = await detectFaces({ image: uri });
      const face = largestFace(faces);
      if (!face) {
        setError('No face detected — center the face and try again.');
        return;
      }
      const embedding = await embed({ uri, bounds: face.bounds });
      setCaptures((prev) => [...prev, { uri, embedding }]);
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!name.trim() || captures.length === 0) return;
    setBusy(true);
    try {
      const embedding = averageEmbeddings(captures.map((c) => c.embedding));
      const photoUri = await saveStudentPhoto(captures[0].uri);
      await createStudent({ classId, fullName: name.trim(), photoUri, embedding });
      navigation.goBack();
    } catch (err) {
      setError(String(err));
    } finally {
      setBusy(false);
    }
  };

  if (!hasPermission) {
    return (
      <Screen>
        <Card>
          <Text style={styles.permTitle}>Camera permission needed</Text>
          <Text style={styles.permBody}>
            AttendFace uses the camera to capture a reference photo for each student.
          </Text>
          <Button title="Grant camera access" onPress={requestPermission} />
        </Card>
      </Screen>
    );
  }

  if (!device) {
    return (
      <Screen>
        <Card>
          <Text style={styles.permBody}>No front camera available on this device.</Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <View style={styles.cameraWrap}>
        <Camera
          ref={camera}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive
          photo
        />
        {busy ? (
          <View style={styles.cameraOverlay}>
            <ActivityIndicator color="#fff" size="large" />
          </View>
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.thumbs}
        contentContainerStyle={{ gap: theme.spacing(1) }}
      >
        {captures.map((c, i) => (
          <Image key={i} source={{ uri: c.uri }} style={styles.thumb} />
        ))}
        {Array.from({ length: MAX_ENROLL_PHOTOS - captures.length }).map((_, i) => (
          <View key={`ph${i}`} style={[styles.thumb, styles.thumbEmpty]} />
        ))}
      </ScrollView>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Button
        title={`Capture photo (${captures.length}/${MAX_ENROLL_PHOTOS})`}
        onPress={capture}
        disabled={captures.length >= MAX_ENROLL_PHOTOS || busy}
        variant="secondary"
      />
      <View style={{ height: theme.spacing(1.5) }} />
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Student full name"
        placeholderTextColor={theme.colors.textMuted}
        style={styles.input}
      />
      <View style={{ height: theme.spacing(1.5) }} />
      <Button
        title="Save student"
        onPress={save}
        disabled={!name.trim() || captures.length === 0 || busy}
        loading={busy}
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
  },
  cameraOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
  },
  thumbs: { flexGrow: 0, marginVertical: theme.spacing(1.5) },
  thumb: { width: 56, height: 56, borderRadius: 8, backgroundColor: theme.colors.surface },
  thumbEmpty: { borderWidth: 1, borderColor: theme.colors.border, borderStyle: 'dashed' },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    color: theme.colors.text,
    fontSize: 17,
    padding: theme.spacing(2),
  },
  error: { color: theme.colors.danger, marginBottom: theme.spacing(1) },
  permTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: theme.spacing(1),
  },
  permBody: { color: theme.colors.textMuted, marginBottom: theme.spacing(2), lineHeight: 20 },
});
