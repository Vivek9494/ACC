import { APP_ORG_NAME, APP_SHORT_NAME } from '@acc/types';
import { Link, useRouter } from 'expo-router';
import { View } from 'react-native';
import { Button } from '../src/components/ui/Button';
import { Text } from '../src/components/ui/Text';
import { SafeAreaView } from 'react-native-safe-area-context';

export default function WelcomeScreen() {
  const router = useRouter();

  return (
    <SafeAreaView className="flex-1 bg-background">
      <View className="flex-1 justify-between px-6 py-12">
        <View className="mt-16 gap-3">
          <Text className="font-sans-medium text-sm uppercase tracking-widest text-primary">
            {APP_ORG_NAME}
          </Text>
          <Text className="font-sans-bold text-4xl leading-tight text-on-surface">
            Welcome to {APP_SHORT_NAME}
          </Text>
          <Text className="font-sans text-base leading-6 text-on-surface-variant">
            Tournament management, ball-by-ball scoring, and stats for the {APP_ORG_NAME}{' '}
            community.
          </Text>
        </View>

        <View className="gap-3 pb-3">
          <Link href="/login" asChild>
            <Button variant="primary" fullWidth label="Log in" />
          </Link>
          <Link href="/signup" asChild>
            <Button variant="secondary" fullWidth label="Create an account" />
          </Link>
          <Button
            variant="secondary"
            fullWidth
            label="Continue as Guest"
            onPress={() => router.replace('/guest')}
            accessibilityLabel="Continue as Guest"
          />
        </View>
      </View>
    </SafeAreaView>
  );
}
