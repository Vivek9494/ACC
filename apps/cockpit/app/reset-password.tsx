import {
  AuthErrorCode,
  CHANGE_PASSWORD_MESSAGES,
  isPasswordPolicyCompliant,
  PASSWORD_POLICY_INVALID_MESSAGE,
} from '@acc/types';
import { ApiRequestError, resetPassword } from '@acc/api-client';
import { Button, Text, TextInput } from '@acc/ui';
import { Link, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AuthCard } from '../src/components/ui/AuthCard';
import { PasswordRequirements } from '../src/components/ui/PasswordRequirements';
import { PasswordToggle } from '../src/components/ui/PasswordToggle';
import { mapPasswordResetApiError } from '../src/lib/password-reset-messages';

/** Step 3 of the reset flow: set the new password with the OTP's reset token. */
export default function ResetPasswordScreen(): React.ReactElement {
  const router = useRouter();
  const { resetToken } = useLocalSearchParams<{ resetToken?: string }>();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!resetToken) return <Redirect href="/forgot-password" />;

  const confirmMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  const canSubmit =
    isPasswordPolicyCompliant(password) && password === confirmPassword && confirmPassword.length > 0;

  async function onSubmit(token: string): Promise<void> {
    setPasswordError(undefined);
    setConfirmError(undefined);
    setFormError(null);
    if (!isPasswordPolicyCompliant(password)) {
      setPasswordError(PASSWORD_POLICY_INVALID_MESSAGE);
      return;
    }
    if (password !== confirmPassword) {
      setConfirmError(CHANGE_PASSWORD_MESSAGES.confirmMismatch);
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword({ resetToken: token, newPassword: password });
      router.replace('/login');
    } catch (err) {
      if (err instanceof ApiRequestError && err.error.code === AuthErrorCode.ResetTokenInvalid) {
        router.replace('/forgot-password');
        return;
      }
      setFormError(mapPasswordResetApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard>
      <Text className="font-sans-bold text-3xl text-on-surface">Create new password</Text>

      <View className="mt-8 gap-5">
        <TextInput
          label="New Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (passwordError) setPasswordError(undefined);
          }}
          secureTextEntry={!showPassword}
          placeholder="Enter your new password"
          rightAccessory={
            <PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />
          }
          error={passwordError}
        />
        <TextInput
          label="Confirm Password"
          value={confirmPassword}
          onChangeText={(text) => {
            setConfirmPassword(text);
            if (confirmError) setConfirmError(undefined);
          }}
          secureTextEntry={!showConfirmPassword}
          placeholder="Re-enter your new password"
          rightAccessory={
            <PasswordToggle
              visible={showConfirmPassword}
              onToggle={() => setShowConfirmPassword((v) => !v)}
            />
          }
          error={confirmMismatch ? CHANGE_PASSWORD_MESSAGES.confirmMismatch : confirmError}
          onSubmitEditing={() => void onSubmit(resetToken)}
        />

        <PasswordRequirements password={password} />

        {formError ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{formError}</Text>
          </View>
        ) : null}

        <Button
          onPress={() => void onSubmit(resetToken)}
          disabled={!canSubmit}
          loading={submitting}
          label="Set New Password"
        />
        <Link href="/login" className="self-center font-sans-semibold text-sm text-primary">
          Back to log in
        </Link>
      </View>
    </AuthCard>
  );
}
