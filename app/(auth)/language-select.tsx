import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  SafeAreaView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { LANGUAGES, Language } from '@/constants/languages';

export default function LanguageSelectScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ current?: string; fromProfile?: string }>();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string>(params.current ?? 'en');
  const [saving, setSaving] = useState(false);

  const filteredLanguages = LANGUAGES.filter(
    (l) =>
      l.name.toLowerCase().includes(search.toLowerCase()) ||
      l.nativeName.toLowerCase().includes(search.toLowerCase()),
  );

  async function handleSave() {
    const lang = LANGUAGES.find((l) => l.code === selected);
    if (!lang) return;

    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      setSaving(false);
      Alert.alert('Error', 'Not authenticated.');
      return;
    }

    const { error } = await supabase
      .from('profiles')
      .update({
        preferred_language: lang.code,
        language_name: lang.name,
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    setSaving(false);

    if (error) {
      Alert.alert('Error', 'Failed to save language preference.');
      return;
    }

    if (params.fromProfile === 'true') {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  }

  const renderItem = ({ item }: { item: Language }) => (
    <TouchableOpacity
      style={[styles.langItem, item.code === selected && styles.langItemSelected]}
      onPress={() => setSelected(item.code)}
      activeOpacity={0.75}
    >
      <Text style={styles.langFlag}>{item.flag}</Text>
      <View style={styles.langInfo}>
        <Text style={styles.langName}>{item.name}</Text>
        <Text style={styles.langNative}>{item.nativeName}</Text>
      </View>
      {item.code === selected && (
        <View style={styles.checkCircle}>
          <Text style={styles.checkMark}>✓</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        {params.fromProfile === 'true' && (
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => router.back()}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Text style={styles.backIcon}>‹</Text>
          </TouchableOpacity>
        )}
        <View style={styles.headerCenter}>
          <Text style={styles.title}>Choose Your Language</Text>
          <Text style={styles.subtitle}>Messages will be translated into your language</Text>
        </View>
      </View>

      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          value={search}
          onChangeText={setSearch}
          placeholder="Search languages..."
          placeholderTextColor="#555577"
          autoCapitalize="none"
        />
        {search.length > 0 && (
          <TouchableOpacity onPress={() => setSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.clearSearch}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <FlatList
        data={filteredLanguages}
        keyExtractor={(item) => item.code}
        renderItem={renderItem}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      />

      <View style={styles.footer}>
        <TouchableOpacity
          style={[styles.saveButton, saving && styles.saveButtonDisabled]}
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.85}
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.saveButtonText}>
              {params.fromProfile === 'true' ? 'Save Language' : 'Continue'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f23',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    marginRight: 12,
  },
  backIcon: {
    fontSize: 32,
    color: '#6c63ff',
    lineHeight: 36,
  },
  headerCenter: {
    flex: 1,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#ffffff',
  },
  subtitle: {
    fontSize: 13,
    color: '#8888aa',
    marginTop: 4,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a35',
    borderRadius: 14,
    marginHorizontal: 20,
    marginBottom: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#33335a',
  },
  searchIcon: {
    fontSize: 16,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 15,
    color: '#ffffff',
  },
  clearSearch: {
    fontSize: 14,
    color: '#8888aa',
    paddingLeft: 8,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  langItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a35',
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#1a1a35',
  },
  langItemSelected: {
    borderColor: '#6c63ff',
    backgroundColor: '#252548',
  },
  langFlag: {
    fontSize: 30,
    marginRight: 14,
  },
  langInfo: {
    flex: 1,
  },
  langName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
  langNative: {
    fontSize: 13,
    color: '#8888aa',
    marginTop: 2,
  },
  checkCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#6c63ff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkMark: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
  footer: {
    padding: 20,
    paddingBottom: 32,
    borderTopWidth: 1,
    borderTopColor: '#1a1a35',
  },
  saveButton: {
    backgroundColor: '#6c63ff',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    shadowColor: '#6c63ff',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    elevation: 6,
  },
  saveButtonDisabled: {
    opacity: 0.7,
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});
