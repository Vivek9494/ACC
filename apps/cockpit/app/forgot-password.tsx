import { formatSignupMobileInput, OTP_LENGTH, SIGNUP_MOBILE_LENGTH } from '@acc/types';
import { ApiRequestError, forgotPassword } from '@acc/api-client';
import { Button, FIELD_ORANGE, Text, TextInput } from '@acc/ui';
import { Ionicons } from '@expo/vector-icons';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AuthCard } from '../src/components/ui/AuthCard';
import { loginMobileForApi, validateLoginMobile } from '../src/lib/login-messages';
import {
  mapPasswordResetApiError,
  PASSWORD_RESET_MESSAGES,
} from '../src/lib/password-reset-messages';

/** Step 1 of the reset flow (same API as mobile): send an OTP to the account's mobile. */
export default function ForgotPasswordScreen(): React.ReactElement {
  const router = useRouter();
  const [mobileNumber, setMobileNumber] = useState('');
  const [mobileError, setMobileError] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  function onMobileChange(text: string): void {
    const formatted = formatSignupMobileInput(text);
    setMobileNumber(formatted);
    if (mobileError !== undefined) setMobileError(validateLoginMobile(formatted));
  }

  async function onSubmit(): Promise<void> {
    const nextMobileError = validateLoginMobile(mobileNumber);
    setMobileError(nextMobileError);
    setError(null);
    if (nextMobileError) return;

    setSubmitting(true);
    const apiMobile = loginMobileForApi(mobileNumber);
    try {
      await forgotPassword({ mobileNumber: apiMobile });
      router.push({ pathname: '/enter-otp', params: { mobile: apiMobile } });
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? mapPasswordResetApiError(err)
          : PASSWORD_RESET_MESSAGES.genericError,
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard>
      <View className="gap-2">
        <Text className="font-sans-bold text-3xl text-on-surface">Reset your password</Text>
        <Text className="font-sans text-base text-on-surface-variant">
          Enter your Canadian mobile number and we&apos;ll send a {OTP_LENGTH}-digit verification
          code.
        </Text>
      </View>

      <View className="mt-8 gap-5">
        <TextInput
          label="Mobile number"
          value={mobileNumber}
          onChangeText={onMobileChange}
          keyboardType="phone-pad"
          autoCapitalize="none"
          placeholder="0000000000"
          maxLength={SIGNUP_MOBILE_LENGTH}
          leadingIcon={<Ionicons name="call-outline" size={20} color={FIELD_ORANGE} />}
          error={mobileError}
          onSubmitEditing={() => void onSubmit()}
        />
        <Text className="font-sans text-sm text-on-surface-variant">
          Canada (+1) — enter your 10-digit mobile number without the country code.
        </Text>

        {error ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{error}</Text>
          </View>
        ) : null}

        <Button onPress={() => void onSubmit()} loading={submitting} label="Send code" />
        <Link href="/login" className="self-center font-sans-semibold text-sm text-primary">
          Back to log in
        </Link>
      </View>
    </AuthCard>
  );
}
