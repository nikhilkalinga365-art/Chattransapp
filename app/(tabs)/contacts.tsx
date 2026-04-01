import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { getLanguageFlag } from '@/constants/languages';
import Avatar from '@/components/Avatar';

interface SearchedUser {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  preferred_language: string;
  language_name: string;
}

export default function ContactsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<SearchedUser[]>([]);
  const [searching, setSearching] = useState(false);
  const [startingChat, setStartingChat] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  async function handleSearch() {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      Alert.alert('Search', 'Enter at least 2 characters to search.');
      return;
    }

    setSearching(true);
    setHasSearched(true);

    const { data, error } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, preferred_language, language_name')
      .ilike('username', `%${searchQuery.trim()}%`)
      .neq('id', user?.id ?? '')
      .limit(20);

    setSearching(false);

    if (error) {
      Alert.alert('Error', 'Failed to search users.');
      return;
    }

    setResults(data ?? []);
  }

  async function handleStartChat(otherUserId: string) {
    if (!user) return;

    setStartingChat(otherUserId);

    try {
      // Check if a conversation already exists between these two users
      const { data: myParticipations } = await supabase
        .from('conversation_participants')
        .select('conversation_id')
        .eq('user_id', user.id);

      const myConvIds = (myParticipations ?? []).map((p) => p.conversation_id);

      if (myConvIds.length > 0) {
        const { data: otherParticipations } = await supabase
          .from('conversation_participants')
          .select('conversation_id')
          .eq('user_id', otherUserId)
          .in('conversation_id', myConvIds);

        if (otherParticipations && otherParticipations.length > 0) {
          // Conversation exists, navigate to it
          const existingConvId = otherParticipations[0].conversation_id;
          setStartingChat(null);
          router.push(`/chat/${existingConvId}`);
          return;
        }
      }

      // Create new conversation
      const { data: newConv, error: convError } = await supabase
        .from('conversations')
        .insert({ last_message: null })
        .select('id')
        .single();

      if (convError || !newConv) {
        throw new Error(convError?.message ?? 'Failed to create conversation');
      }

      // Add both participants
      const { error: participantError } = await supabase
        .from('conversation_participants')
        .insert([
          { conversation_id: newConv.id, user_id: user.id },
          { conversation_id: newConv.id, user_id: otherUserId },
        ]);

      if (participantError) {
        throw new Error(participantError.message);
      }

      setStartingChat(null);
      router.push(`/chat/${newConv.id}`);
    } catch (err: unknown) {
      setStartingChat(null);
      Alert.alert('Error', err instanceof Error ? err.message : 'Failed to start chat.');
    }
  }

  function renderUser({ item }: { item: SearchedUser }) {
    const isStarting = startingChat === item.id;

    return (
      <TouchableOpacity
        style={styles.userItem}
        onPress={() => handleStartChat(item.id)}
        disabled={isStarting}
        activeOpacity={0.75}
      >
        <Avatar name={item.display_name} username={item.username} size={50} />
        <View style={styles.userInfo}>
          <Text style={styles.userName}>{item.display_name}</Text>
          <View style={styles.userMeta}>
            <Text style={styles.userUsername}>@{item.username}</Text>
            <Text style={styles.userLang}>
              {getLanguageFlag(item.preferred_language)} {item.language_name}
            </Text>
          </View>
        </View>
        {isStarting ? (
          <ActivityIndicator size="small" color="#6c63ff" />
        ) : (
          <View style={styles.chatButton}>
            <Text style={styles.chatButtonText}>Chat</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Find People</Text>
        <Text style={styles.headerSubtitle}>Search by username to start chatting</Text>
      </View>

      <View style={styles.searchBar}>
        <Text style={styles.searchIconText}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by username..."
          placeholderTextColor="#555577"
          autoCapitalize="none"
          autoComplete="off"
          returnKeyType="search"
          onSubmitEditing={handleSearch}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity
            onPress={() => {
              setSearchQuery('');
              setResults([]);
              setHasSearched(false);
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          >
            <Text style={styles.clearText}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <TouchableOpacity
        style={[styles.searchButton, searching && styles.searchButtonDisabled]}
        onPress={handleSearch}
        disabled={searching}
        activeOpacity={0.85}
      >
        {searching ? (
          <ActivityIndicator color="#fff" size="small" />
        ) : (
          <Text style={styles.searchButtonText}>Search</Text>
        )}
      </TouchableOpacity>

      {hasSearched && !searching && results.length === 0 && (
        <View style={styles.noResultsContainer}>
          <Text style={styles.noResultsIcon}>👤</Text>
          <Text style={styles.noResultsTitle}>No users found</Text>
          <Text style={styles.noResultsSubtitle}>
            Try a different username
          </Text>
        </View>
      )}

      {!hasSearched && (
        <View style={styles.hintContainer}>
          <Text style={styles.hintIcon}>🌍</Text>
          <Text style={styles.hintTitle}>Chat across languages</Text>
          <Text style={styles.hintText}>
            Find friends by their username. Messages are automatically translated into each
            person's preferred language.
          </Text>
        </View>
      )}

      <FlatList
        data={results}
        keyExtractor={(item) => item.id}
        renderItem={renderUser}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ItemSeparatorComponent={() => <View style={styles.separator} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f23',
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a35',
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#ffffff',
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#8888aa',
    marginTop: 4,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a35',
    borderRadius: 14,
    marginHorizontal: 20,
    marginTop: 16,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: '#33335a',
  },
  searchIconText: {
    fontSize: 16,
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 13,
    fontSize: 15,
    color: '#ffffff',
  },
  clearText: {
    fontSize: 14,
    color: '#8888aa',
    paddingLeft: 8,
  },
  searchButton: {
    backgroundColor: '#6c63ff',
    borderRadius: 12,
    paddingVertical: 13,
    marginHorizontal: 20,
    marginTop: 12,
    alignItems: 'center',
  },
  searchButtonDisabled: {
    opacity: 0.6,
  },
  searchButtonText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
  listContent: {
    paddingVertical: 8,
    paddingHorizontal: 20,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
  },
  userInfo: {
    flex: 1,
    marginHorizontal: 12,
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 3,
  },
  userMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userUsername: {
    fontSize: 13,
    color: '#8888aa',
  },
  userLang: {
    fontSize: 13,
    color: '#8888aa',
  },
  chatButton: {
    backgroundColor: '#252545',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: '#6c63ff',
  },
  chatButtonText: {
    color: '#6c63ff',
    fontSize: 13,
    fontWeight: '700',
  },
  separator: {
    height: 1,
    backgroundColor: '#1a1a35',
  },
  noResultsContainer: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 40,
  },
  noResultsIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  noResultsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 6,
  },
  noResultsSubtitle: {
    fontSize: 14,
    color: '#8888aa',
    textAlign: 'center',
  },
  hintContainer: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 40,
  },
  hintIcon: {
    fontSize: 56,
    marginBottom: 16,
  },
  hintTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 10,
  },
  hintText: {
    fontSize: 14,
    color: '#8888aa',
    textAlign: 'center',
    lineHeight: 22,
  },
});
