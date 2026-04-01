import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { getTranslation, detectLanguage } from '@/lib/translate';

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  original_text: string;
  original_language: string;
  translations: Record<string, string>;
  created_at: string;
  // Resolved display text (translated or original)
  displayText: string;
  isTranslated: boolean;
}

interface UseMessagesOptions {
  conversationId: string;
  currentUserId: string;
  currentUserLanguage: string;
}

interface UseMessagesReturn {
  messages: Message[];
  loading: boolean;
  sendMessage: (text: string) => Promise<void>;
  toggleOriginal: (messageId: string) => void;
  showOriginalMap: Record<string, boolean>;
}

export function useMessages({
  conversationId,
  currentUserId,
  currentUserLanguage,
}: UseMessagesOptions): UseMessagesReturn {
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOriginalMap, setShowOriginalMap] = useState<Record<string, boolean>>({});
  // Track messages currently being translated to avoid duplicate requests
  const translatingRef = useRef<Set<string>>(new Set());

  /**
   * Resolve the display text for a message based on the current user's language.
   * If a cached translation exists, use it. Otherwise translate and cache.
   */
  const resolveDisplayText = useCallback(
    async (
      msg: Omit<Message, 'displayText' | 'isTranslated'>,
    ): Promise<{ displayText: string; isTranslated: boolean; updatedTranslations: Record<string, string> | null }> => {
      // Own messages: show original
      if (msg.sender_id === currentUserId) {
        return { displayText: msg.original_text, isTranslated: false, updatedTranslations: null };
      }

      // Same language as original: show original
      if (msg.original_language === currentUserLanguage) {
        return { displayText: msg.original_text, isTranslated: false, updatedTranslations: null };
      }

      const { text, updatedCache } = await getTranslation(
        msg.original_text,
        msg.original_language,
        currentUserLanguage,
        msg.translations,
      );

      const isTranslated = text !== msg.original_text;

      // Persist the new translation back to Supabase
      if (updatedCache) {
        supabase
          .from('messages')
          .update({ translations: updatedCache })
          .eq('id', msg.id)
          .then(({ error }) => {
            if (error) console.warn('Failed to cache translation:', error.message);
          });
      }

      return {
        displayText: text,
        isTranslated,
        updatedTranslations: updatedCache,
      };
    },
    [currentUserId, currentUserLanguage],
  );

  const processMessages = useCallback(
    async (rawMessages: Omit<Message, 'displayText' | 'isTranslated'>[]) => {
      const processed: Message[] = await Promise.all(
        rawMessages.map(async (msg) => {
          const { displayText, isTranslated, updatedTranslations } = await resolveDisplayText(msg);
          return {
            ...msg,
            translations: updatedTranslations ?? msg.translations,
            displayText,
            isTranslated,
          };
        }),
      );
      setMessages(processed);
      setLoading(false);
    },
    [resolveDisplayText],
  );

  const fetchMessages = useCallback(async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: false })
      .limit(100);

    if (error) {
      console.warn('fetchMessages error:', error.message);
      setLoading(false);
      return;
    }

    await processMessages(data ?? []);
  }, [conversationId, processMessages]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  // Real-time subscription
  useEffect(() => {
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        async (payload) => {
          const newMsg = payload.new as Omit<Message, 'displayText' | 'isTranslated'>;

          // Avoid re-processing if already translating
          if (translatingRef.current.has(newMsg.id)) return;
          translatingRef.current.add(newMsg.id);

          const { displayText, isTranslated, updatedTranslations } =
            await resolveDisplayText(newMsg);
          const processed: Message = {
            ...newMsg,
            translations: updatedTranslations ?? newMsg.translations,
            displayText,
            isTranslated,
          };

          translatingRef.current.delete(newMsg.id);

          setMessages((prev) => {
            // Avoid duplicates
            if (prev.some((m) => m.id === processed.id)) return prev;
            return [processed, ...prev];
          });
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${conversationId}`,
        },
        (payload) => {
          const updated = payload.new as Omit<Message, 'displayText' | 'isTranslated'>;
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== updated.id) return m;
              // Update translations cache but keep current displayText unless it was empty
              const cachedTranslation = updated.translations?.[currentUserLanguage];
              if (cachedTranslation && !m.isTranslated) {
                return { ...m, translations: updated.translations, displayText: cachedTranslation, isTranslated: true };
              }
              return { ...m, translations: updated.translations };
            }),
          );
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, resolveDisplayText, currentUserLanguage]);

  const sendMessage = useCallback(
    async (text: string) => {
      if (!text.trim()) return;

      // Detect original language
      const detectedLang = await detectLanguage(text);

      const messageData = {
        conversation_id: conversationId,
        sender_id: currentUserId,
        original_text: text.trim(),
        original_language: detectedLang,
        translations: {} as Record<string, string>,
      };

      const { data: insertedMsg, error } = await supabase
        .from('messages')
        .insert(messageData)
        .select()
        .single();

      if (error) {
        console.warn('sendMessage error:', error.message);
        throw error;
      }

      // Update conversation's last_message
      await supabase
        .from('conversations')
        .update({
          last_message: text.trim().slice(0, 100),
          last_message_at: new Date().toISOString(),
        })
        .eq('id', conversationId);

      // Fire-and-forget: translate for all conversation participants
      if (insertedMsg) {
        translateForParticipants(insertedMsg.id, text.trim(), detectedLang, conversationId);
      }
    },
    [conversationId, currentUserId],
  );

  const toggleOriginal = useCallback((messageId: string) => {
    setShowOriginalMap((prev) => ({ ...prev, [messageId]: !prev[messageId] }));
  }, []);

  return { messages, loading, sendMessage, toggleOriginal, showOriginalMap };
}

/**
 * Translate a message for all participants in a conversation.
 * Runs in the background after a message is sent.
 */
async function translateForParticipants(
  messageId: string,
  originalText: string,
  originalLanguage: string,
  conversationId: string,
) {
  try {
    const { data: participants } = await supabase
      .from('conversation_participants')
      .select('user_id')
      .eq('conversation_id', conversationId);

    if (!participants?.length) return;

    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, preferred_language')
      .in(
        'id',
        participants.map((p) => p.user_id),
      );

    if (!profiles?.length) return;

    const translations: Record<string, string> = {};

    for (const profile of profiles) {
      if (profile.preferred_language !== originalLanguage) {
        const { text } = await getTranslation(
          originalText,
          originalLanguage,
          profile.preferred_language,
          translations,
        );
        translations[profile.preferred_language] = text;
      }
    }

    if (Object.keys(translations).length > 0) {
      await supabase
        .from('messages')
        .update({ translations })
        .eq('id', messageId);
    }
  } catch (err) {
    console.warn('translateForParticipants error:', err);
  }
}
