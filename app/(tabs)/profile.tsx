import { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Alert,
  ActivityIndicator,
  ScrollView,
  TextInput,
} from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { getLanguageFlag, getLanguageByCode } from '@/constants/languages';
import Avatar from '@/components/Avatar';
import LanguagePicker from '@/components/LanguagePicker';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, profile, refreshProfile } = useAuth();
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [newDisplayName, setNewDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);

  async function handleSignOut() {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          setSigningOut(true);
          await supabase.auth.signOut();
          setSigningOut(false);
          router.replace('/(auth)/login');
        },
      },
    ]);
  }

  async function handleLanguageChange(langCode: string, langName: string) {
    if (!user) return;
    const { error } = await supabase
      .from('profiles')
      .update({
        preferred_language: langCode,
        language_name: langName,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    if (error) {
      Alert.alert('Error', 'Failed to update language.');
      return;
    }
    await refreshProfile();
    setShowLanguagePicker(false);
  }

  async function handleSaveDisplayName() {
    if (!user || !newDisplayName.trim()) return;
    setSavingName(true);
    const { error } = await supabase
      .from('profiles')
      .update({ display_name: newDisplayName.trim(), updated_at: new Date().toISOString() })
      .eq('id', user.id);
    setSavingName(false);

    if (error) {
      Alert.alert('Error', 'Failed to update name.');
      return;
    }
    await refreshProfile();
    setEditingName(false);
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6c63ff" />
        </View>
      </SafeAreaView>
    );
  }

  const lang = getLanguageByCode(profile.preferred_language);

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Profile</Text>
        </View>

        {/* Avatar & Name */}
        <View style={styles.avatarSection}>
          <Avatar
            name={profile.display_name}
            username={profile.username}
            size={90}
            fontSize={34}
          />
          {editingName ? (
            <View style={styles.editNameRow}>
              <TextInput
                style={styles.editNameInput}
                value={newDisplayName}
                onChangeText={setNewDisplayName}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSaveDisplayName}
              />
              <TouchableOpacity
                style={styles.editNameSave}
                onPress={handleSaveDisplayName}
                disabled={savingName}
              >
                {savingName ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.editNameSaveText}>Save</Text>
                )}
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.editNameCancel}
                onPress={() => setEditingName(false)}
              >
                <Text style={styles.editNameCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => {
                setNewDisplayName(profile.display_name);
                setEditingName(true);
              }}
              activeOpacity={0.75}
            >
              <Text style={styles.displayName}>{profile.display_name}</Text>
              <Text style={styles.editHint}>Tap to edit name ✏️</Text>
            </TouchableOpacity>
          )}
          <Text style={styles.username}>@{profile.username}</Text>
        </View>

        {/* Info cards */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Account</Text>
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.cardRowLeft}>
                <Text style={styles.cardRowIcon}>📧</Text>
                <Text style={styles.cardRowLabel}>Email</Text>
              </View>
              <Text style={styles.cardRowValue} numberOfLines={1}>
                {user?.email}
              </Text>
            </View>
            <View style={styles.cardDivider} />
            <View style={styles.cardRow}>
              <View style={styles.cardRowLeft}>
                <Text style={styles.cardRowIcon}>👤</Text>
                <Text style={styles.cardRowLabel}>Username</Text>
              </View>
              <Text style={styles.cardRowValue}>@{profile.username}</Text>
            </View>
          </View>
        </View>

        {/* Language */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Language Preference</Text>
          <TouchableOpacity
            style={styles.languageCard}
            onPress={() => setShowLanguagePicker(true)}
            activeOpacity={0.8}
          >
            <View style={styles.languageCardLeft}>
              <Text style={styles.languageFlag}>
                {lang?.flag ?? getLanguageFlag(profile.preferred_language)}
              </Text>
              <View>
                <Text style={styles.languageName}>{profile.language_name}</Text>
                <Text style={styles.languageNative}>{lang?.nativeName}</Text>
              </View>
            </View>
            <View style={styles.changeButton}>
              <Text style={styles.changeButtonText}>Change</Text>
            </View>
          </TouchableOpacity>
          <Text style={styles.languageHint}>
            All incoming messages will be translated to {profile.language_name}
          </Text>
        </View>

        {/* Sign out */}
        <View style={styles.section}>
          <TouchableOpacity
            style={[styles.signOutButton, signingOut && styles.signOutButtonDisabled]}
            onPress={handleSignOut}
            disabled={signingOut}
            activeOpacity={0.8}
          >
            {signingOut ? (
              <ActivityIndicator color="#ff6584" size="small" />
            ) : (
              <>
                <Text style={styles.signOutIcon}>🚪</Text>
                <Text style={styles.signOutText}>Sign Out</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>

      <LanguagePicker
        visible={showLanguagePicker}
        currentCode={profile.preferred_language}
        onSelect={(lang) => handleLanguageChange(lang.code, lang.name)}
        onClose={() => setShowLanguagePicker(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f23',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a35',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
  },
  avatarSection: {
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 24,
  },
  displayName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#ffffff',
    textAlign: 'center',
    marginTop: 14,
  },
  editHint: {
    fontSize: 12,
    color: '#6c63ff',
    textAlign: 'center',
    marginTop: 4,
  },
  editNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
    gap: 8,
  },
  editNameInput: {
    backgroundColor: '#1a1a35',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    color: '#ffffff',
    borderWidth: 1,
    borderColor: '#6c63ff',
    minWidth: 150,
  },
  editNameSave: {
    backgroundColor: '#6c63ff',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  editNameSaveText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 13,
  },
  editNameCancel: {
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  editNameCancelText: {
    color: '#8888aa',
    fontSize: 13,
  },
  username: {
    fontSize: 15,
    color: '#8888aa',
    marginTop: 4,
  },
  section: {
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8888aa',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
  },
  card: {
    backgroundColor: '#1a1a35',
    borderRadius: 16,
    overflow: 'hidden',
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  cardRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardRowIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  cardRowLabel: {
    fontSize: 15,
    color: '#aaaacc',
  },
  cardRowValue: {
    fontSize: 15,
    color: '#ffffff',
    fontWeight: '500',
    maxWidth: '60%',
  },
  cardDivider: {
    height: 1,
    backgroundColor: '#252545',
    marginHorizontal: 16,
  },
  languageCard: {
    backgroundColor: '#1a1a35',
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  languageCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  languageFlag: {
    fontSize: 32,
  },
  languageName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  languageNative: {
    fontSize: 13,
    color: '#8888aa',
    marginTop: 2,
  },
  changeButton: {
    backgroundColor: '#252545',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#6c63ff',
  },
  changeButtonText: {
    color: '#6c63ff',
    fontSize: 13,
    fontWeight: '700',
  },
  languageHint: {
    fontSize: 12,
    color: '#555577',
    marginTop: 8,
    marginLeft: 4,
  },
  signOutButton: {
    backgroundColor: '#1a1a35',
    borderRadius: 16,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ff6584',
    gap: 8,
  },
  signOutButtonDisabled: {
    opacity: 0.6,
  },
  signOutIcon: {
    fontSize: 18,
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ff6584',
  },
});
