import { formatCanadianMobileMasked, OTP_LENGTH, OTP_RESEND_COOLDOWN_SECONDS } from '@acc/types';
import { forgotPassword, verifyResetOtp } from '@acc/api-client';
import { Button, Text } from '@acc/ui';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { OtpInput } from '../src/components/OtpInput';
import { AuthCard } from '../src/components/ui/AuthCard';
import {
  mapPasswordResetApiError,
  PASSWORD_RESET_MESSAGES,
} from '../src/lib/password-reset-messages';

function formatCountdown(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

/** Step 2 of the reset flow: verify the OTP, get a reset token. */
export default function EnterOtpScreen(): React.ReactElement {
  const router = useRouter();
  const { mobile } = useLocalSearchParams<{ mobile?: string }>();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(OTP_RESEND_COOLDOWN_SECONDS);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((c) => (c > 0 ? c - 1 : 0)), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const maskedNumber = mobile ? formatCanadianMobileMasked(mobile) : '+1 (***) ***-****';

  async function onVerify(): Promise<void> {
    if (otp.length !== OTP_LENGTH) {
      setError(PASSWORD_RESET_MESSAGES.otpRequired);
      return;
    }
    if (!mobile) {
      setError(PASSWORD_RESET_MESSAGES.resetTokenMissing);
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const { resetToken } = await verifyResetOtp({ mobileNumber: mobile, otp });
      router.push({ pathname: '/reset-password', params: { resetToken } });
    } catch (err) {
      setError(mapPasswordResetApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function onResend(): Promise<void> {
    if (!mobile || cooldown > 0 || resending) return;
    setResending(true);
    setError(null);
    try {
      await forgotPassword({ mobileNumber: mobile });
      setCooldown(OTP_RESEND_COOLDOWN_SECONDS);
      setOtp('');
    } catch (err) {
      setError(mapPasswordResetApiError(err));
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthCard>
      <View className="gap-2">
        <Text className="font-sans-bold text-3xl text-on-surface">Check your phone</Text>
        <Text className="font-sans text-base text-on-surface-variant">
          Enter the {OTP_LENGTH}-digit code sent to{' '}
          <Text className="font-sans-semibold text-on-surface">{maskedNumber}</Text>
        </Text>
      </View>

      <View className="mt-8 gap-5">
        <OtpInput value={otp} onChange={setOtp} length={OTP_LENGTH} autoFocus />

        {error ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{error}</Text>
          </View>
        ) : null}

        <Button
          onPress={() => void onVerify()}
          disabled={otp.length !== OTP_LENGTH}
          loading={submitting}
          label="Verify & Proceed"
        />

        <View className="items-center gap-1">
          <View className="flex-row flex-wrap justify-center gap-1">
            <Text className="font-sans text-sm text-on-surface-variant">
              Didn&apos;t receive the code?
            </Text>
            <Pressable
              onPress={() => void onResend()}
              disabled={resending || cooldown > 0}
              accessibilityRole="button"
            >
              <Text
                className={`font-sans-semibold text-sm ${cooldown > 0 ? 'text-on-surface-variant' : 'text-primary'}`}
              >
                {resending ? 'Sending…' : 'Resend OTP'}
              </Text>
            </Pressable>
          </View>
          {cooldown > 0 ? (
            <Text className="font-sans text-xs text-on-surface-variant">
              Resend available in {formatCountdown(cooldown)}
            </Text>
          ) : null}
        </View>
        <Link href="/login" className="self-center font-sans-semibold text-sm text-primary">
          Back to log in
        </Link>
      </View>
    </AuthCard>
  );
}
