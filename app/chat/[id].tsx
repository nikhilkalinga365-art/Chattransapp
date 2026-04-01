import { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/hooks/useAuth';
import { useMessages } from '@/hooks/useMessages';
import { getLanguageFlag } from '@/constants/languages';
import MessageBubble from '@/components/MessageBubble';
import Avatar from '@/components/Avatar';

interface OtherUser {
  id: string;
  username: string;
  display_name: string;
  avatar_url: string | null;
  preferred_language: string;
  language_name: string;
}

export default function ChatScreen() {
  const { id: conversationId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user, profile } = useAuth();
  const [otherUser, setOtherUser] = useState<OtherUser | null>(null);
  const [loadingHeader, setLoadingHeader] = useState(true);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const flatListRef = useRef<FlatList>(null);

  const { messages, loading, sendMessage, toggleOriginal, showOriginalMap } = useMessages({
    conversationId: conversationId ?? '',
    currentUserId: user?.id ?? '',
    currentUserLanguage: profile?.preferred_language ?? 'en',
  });

  // Fetch the other participant's profile
  const fetchOtherUser = useCallback(async () => {
    if (!conversationId || !user) return;

    const { data: participants, error } = await supabase
      .from('conversation_participants')
      .select('user_id')
      .eq('conversation_id', conversationId);

    if (error || !participants) {
      setLoadingHeader(false);
      return;
    }

    const otherUserId = participants
      .map((p) => p.user_id)
      .find((id) => id !== user.id);

    if (!otherUserId) {
      setLoadingHeader(false);
      return;
    }

    const { data: profileData } = await supabase
      .from('profiles')
      .select('id, username, display_name, avatar_url, preferred_language, language_name')
      .eq('id', otherUserId)
      .single();

    if (profileData) {
      setOtherUser(profileData);
    }
    setLoadingHeader(false);
  }, [conversationId, user]);

  useEffect(() => {
    fetchOtherUser();
  }, [fetchOtherUser]);

  async function handleSend() {
    const text = inputText.trim();
    if (!text || sending) return;

    setInputText('');
    setSending(true);

    try {
      await sendMessage(text);
    } catch {
      Alert.alert('Error', 'Failed to send message. Please try again.');
      setInputText(text);
    } finally {
      setSending(false);
    }
  }

  if (!conversationId) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.errorText}>Invalid conversation</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Text style={styles.backIcon}>‹</Text>
        </TouchableOpacity>

        {loadingHeader ? (
          <View style={styles.headerInfo}>
            <ActivityIndicator size="small" color="#6c63ff" />
          </View>
        ) : otherUser ? (
          <View style={styles.headerInfo}>
            <Avatar
              name={otherUser.display_name}
              username={otherUser.username}
              size={40}
              fontSize={16}
            />
            <View style={styles.headerText}>
              <Text style={styles.headerName} numberOfLines={1}>
                {otherUser.display_name}
              </Text>
              <View style={styles.headerMeta}>
                <Text style={styles.headerLang}>
                  {getLanguageFlag(otherUser.preferred_language)} {otherUser.language_name}
                </Text>
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.headerInfo}>
            <Text style={styles.headerName}>Chat</Text>
          </View>
        )}

        {/* Translation indicator */}
        {profile && otherUser && profile.preferred_language !== otherUser.preferred_language && (
          <View style={styles.translationBadge}>
            <Text style={styles.translationBadgeText}>
              {getLanguageFlag(otherUser.preferred_language)}→
              {getLanguageFlag(profile.preferred_language)}
            </Text>
          </View>
        )}
      </View>

      {/* Messages */}
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
      >
        {loading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6c63ff" />
          </View>
        ) : (
          <FlatList
            ref={flatListRef}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <MessageBubble
                message={item}
                isOwn={item.sender_id === user?.id}
                showOriginal={showOriginalMap[item.id] ?? false}
                onToggleOriginal={() => toggleOriginal(item.id)}
                currentUserLanguage={profile?.preferred_language ?? 'en'}
              />
            )}
            inverted
            contentContainerStyle={styles.messagesList}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <View style={styles.emptyChat}>
                <Text style={styles.emptyChatIcon}>👋</Text>
                <Text style={styles.emptyChatText}>
                  Say hello! Your messages will be auto-translated.
                </Text>
              </View>
            }
          />
        )}

        {/* Input bar */}
        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            value={inputText}
            onChangeText={setInputText}
            placeholder="Type a message..."
            placeholderTextColor="#555577"
            multiline
            maxLength={2000}
            returnKeyType="default"
          />
          <TouchableOpacity
            style={[
              styles.sendButton,
              (!inputText.trim() || sending) && styles.sendButtonDisabled,
            ]}
            onPress={handleSend}
            disabled={!inputText.trim() || sending}
            activeOpacity={0.8}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text style={styles.sendButtonIcon}>➤</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f0f23',
  },
  errorText: {
    color: '#ff6584',
    textAlign: 'center',
    marginTop: 40,
    fontSize: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a35',
    backgroundColor: '#0f0f23',
  },
  backButton: {
    marginRight: 4,
    paddingHorizontal: 4,
  },
  backIcon: {
    fontSize: 32,
    color: '#6c63ff',
    lineHeight: 36,
  },
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  headerText: {
    flex: 1,
    minWidth: 0,
  },
  headerName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#ffffff',
  },
  headerMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  headerLang: {
    fontSize: 12,
    color: '#8888aa',
  },
  translationBadge: {
    backgroundColor: '#252545',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#33335a',
  },
  translationBadgeText: {
    fontSize: 13,
  },
  keyboardView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messagesList: {
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  emptyChat: {
    alignItems: 'center',
    paddingTop: 80,
    transform: [{ scaleY: -1 }],
  },
  emptyChatIcon: {
    fontSize: 48,
    marginBottom: 12,
  },
  emptyChatText: {
    fontSize: 14,
    color: '#8888aa',
    textAlign: 'center',
    paddingHorizontal: 40,
    lineHeight: 20,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 10,
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
    borderTopWidth: 1,
    borderTopColor: '#1a1a35',
    backgroundColor: '#0f0f23',
    gap: 8,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#1a1a35',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingTop: 11,
    paddingBottom: 11,
    fontSize: 15,
    color: '#ffffff',
    borderWidth: 1,
    borderColor: '#33335a',
    maxHeight: 120,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#6c63ff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#6c63ff',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 4,
  },
  sendButtonDisabled: {
    backgroundColor: '#33335a',
    shadowOpacity: 0,
    elevation: 0,
  },
  sendButtonIcon: {
    fontSize: 16,
    color: '#ffffff',
    marginLeft: 2,
  },
});
