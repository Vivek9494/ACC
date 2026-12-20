import {
  CHANGE_PASSWORD_MESSAGES,
  isPasswordPolicyCompliant,
  PASSWORD_POLICY_INVALID_MESSAGE,
} from '@acc/types';
import { ApiRequestError, completeForcedPasswordChange } from '@acc/api-client';
import { Button, FIELD_ORANGE, Text, TextInput } from '@acc/ui';
import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { View } from 'react-native';

import { AuthCard } from '../src/components/ui/AuthCard';
import { PasswordRequirements } from '../src/components/ui/PasswordRequirements';
import { PasswordToggle } from '../src/components/ui/PasswordToggle';
import { useAuth } from '../src/lib/auth-context';
import { getCockpitCapabilities } from '../src/lib/cockpit-environment';

/** Forced password change; the root layout sends users here while `mustChangePassword` is set. */
export default function ChangePasswordScreen(): React.ReactElement {
  const { clearMustChangePassword } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const confirmMismatch = confirmPassword.length > 0 && password !== confirmPassword;
  const canSubmit =
    isPasswordPolicyCompliant(password) && password === confirmPassword && confirmPassword.length > 0;

  async function onSubmit(): Promise<void> {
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
      await completeForcedPasswordChange({ newPassword: password });
      getCockpitCapabilities().nativeWindow?.returnToBroadcastHome?.();
      // Browser: the root layout now redirects to the match list.
      clearMustChangePassword();
    } catch (err) {
      setFormError(
        err instanceof ApiRequestError ? err.message : 'Something went wrong. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard>
      <View className="items-center">
        <View className="mb-6 rounded-full bg-primary-fixed p-5">
          <Ionicons name="lock-open-outline" size={40} color={FIELD_ORANGE} />
        </View>
        <Text className="text-center font-sans-bold text-3xl text-on-surface">Set a new password</Text>
        <Text className="mt-3 text-center font-sans text-base text-on-surface-variant">
          Your account requires a new password before you can continue.
        </Text>
      </View>

      <View className="mt-10 gap-5">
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
        />

        <PasswordRequirements password={password} />

        {formError ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{formError}</Text>
          </View>
        ) : null}

        <Button
          onPress={() => void onSubmit()}
          disabled={!canSubmit}
          loading={submitting}
          label="Set New Password"
          className="mt-2"
        />
      </View>
    </AuthCard>
  );
}
