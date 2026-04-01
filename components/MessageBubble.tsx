import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Message } from '@/hooks/useMessages';
import { getLanguageFlag, getLanguageName } from '@/constants/languages';

function formatMessageTime(isoString: string): string {
  return new Date(isoString).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface MessageBubbleProps {
  message: Message;
  isOwn: boolean;
  showOriginal: boolean;
  onToggleOriginal: () => void;
  currentUserLanguage: string;
}

export default function MessageBubble({
  message,
  isOwn,
  showOriginal,
  onToggleOriginal,
  currentUserLanguage,
}: MessageBubbleProps) {
  const shownText = showOriginal ? message.original_text : message.displayText;
  const canToggle = message.isTranslated && !isOwn;
  const translatedFromFlag = getLanguageFlag(message.original_language);
  const translatedFromName = getLanguageName(message.original_language);

  return (
    <View style={[styles.wrapper, isOwn ? styles.wrapperOwn : styles.wrapperOther]}>
      <View
        style={[
          styles.bubble,
          isOwn ? styles.bubbleOwn : styles.bubbleOther,
        ]}
      >
        <Text style={[styles.messageText, isOwn ? styles.messageTextOwn : styles.messageTextOther]}>
          {shownText}
        </Text>

        <View style={styles.metaRow}>
          {canToggle && !isOwn && (
            <TouchableOpacity
              onPress={onToggleOriginal}
              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
              style={styles.toggleButton}
            >
              <Text style={styles.toggleText}>
                {showOriginal
                  ? `Show ${getLanguageFlag(currentUserLanguage)} translation`
                  : `Show ${translatedFromFlag} original`}
              </Text>
            </TouchableOpacity>
          )}
          <Text style={[styles.timestamp, isOwn ? styles.timestampOwn : styles.timestampOther]}>
            {formatMessageTime(message.created_at)}
          </Text>
        </View>

        {/* Translation label for received messages */}
        {!isOwn && message.isTranslated && !showOriginal && (
          <View style={styles.translationLabel}>
            <Text style={styles.translationLabelText}>
              {translatedFromFlag} Translated from {translatedFromName}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: 3,
    maxWidth: '78%',
  },
  wrapperOwn: {
    alignSelf: 'flex-end',
  },
  wrapperOther: {
    alignSelf: 'flex-start',
  },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleOwn: {
    backgroundColor: '#6c63ff',
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: '#252545',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    fontSize: 15,
    lineHeight: 21,
  },
  messageTextOwn: {
    color: '#ffffff',
  },
  messageTextOther: {
    color: '#ffffff',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: 5,
    gap: 8,
    flexWrap: 'wrap',
  },
  toggleButton: {
    paddingVertical: 1,
  },
  toggleText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.65)',
    fontStyle: 'italic',
  },
  timestamp: {
    fontSize: 11,
  },
  timestampOwn: {
    color: 'rgba(255,255,255,0.6)',
  },
  timestampOther: {
    color: '#666688',
  },
  translationLabel: {
    marginTop: 4,
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  translationLabelText: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    fontStyle: 'italic',
  },
});
