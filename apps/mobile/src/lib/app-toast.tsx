import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, View } from 'react-native';

import { Text } from '../components/ui/Text';

type ToastListener = (message: string) => void;

const listeners = new Set<ToastListener>();

/** Show a non-blocking toast (rendered by {@link AppToastHost}). */
export function showAppToast(message: string): void {
  for (const listener of listeners) {
    listener(message);
  }
}

function subscribeAppToast(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const AUTO_DISMISS_MS = 2500;

/** Root-level toast host — mount once under the app shell. */
export function AppToastHost(): React.ReactElement | null {
  const [message, setMessage] = useState<string | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return subscribeAppToast((next) => {
      if (timerRef.current != null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setMessage(next);
      opacity.setValue(0);
      Animated.timing(opacity, {
        toValue: 1,
        duration: 160,
        useNativeDriver: true,
      }).start();
      timerRef.current = setTimeout(() => {
        Animated.timing(opacity, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }).start(({ finished }) => {
          if (finished) {
            setMessage(null);
          }
        });
      }, AUTO_DISMISS_MS);
    });
  }, [opacity]);

  useEffect(() => {
    return () => {
      if (timerRef.current != null) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  if (!message) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.host}>
      <Animated.View style={[styles.toast, { opacity }]}>
        <Text className="text-center font-sans-semibold text-body text-white">{message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 48,
    paddingHorizontal: 24,
    zIndex: 1000,
  },
  toast: {
    maxWidth: '100%',
    borderRadius: 12,
    backgroundColor: 'rgba(1, 64, 109, 0.92)',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
