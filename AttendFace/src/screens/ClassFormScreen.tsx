import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';

import { Button, Screen } from '@/components/ui';
import { createClass, getClass, updateClass } from '@/db/database';
import type { RootScreenProps } from '@/navigation/types';
import { theme } from '@/theme';

export default function ClassFormScreen({
  navigation,
  route,
}: RootScreenProps<'ClassForm'>) {
  const classId = route.params?.classId;
  const isEdit = classId != null;
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    navigation.setOptions({ title: isEdit ? 'Edit class' : 'New class' });
    if (isEdit) {
      getClass(classId).then((c) => c && setName(c.name));
    }
  }, [classId, isEdit, navigation]);

  const onSave = async () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSaving(true);
    try {
      if (isEdit) await updateClass(classId, trimmed);
      else await createClass(trimmed);
      navigation.goBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <Text style={styles.label}>Class name</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="e.g. Biology 101 — Period 3"
        placeholderTextColor={theme.colors.textMuted}
        style={styles.input}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={onSave}
      />
      <View style={{ height: theme.spacing(2) }} />
      <Button
        title={isEdit ? 'Save changes' : 'Create class'}
        onPress={onSave}
        disabled={!name.trim()}
        loading={saving}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { color: theme.colors.textMuted, marginBottom: theme.spacing(1) },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    color: theme.colors.text,
    fontSize: 17,
    padding: theme.spacing(2),
  },
});
