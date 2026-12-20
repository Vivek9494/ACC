import { APP_ORG_NAME, AuthErrorCode } from '@acc/types';
import { ApiRequestError, SessionExpiredError } from '@acc/api-client';
import { Button, Text, TextInput } from '@acc/ui';
import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AuthCard } from '../src/components/ui/AuthCard';
import { Checkbox } from '../src/components/ui/Checkbox';
import { PasswordToggle } from '../src/components/ui/PasswordToggle';
import { useAuth } from '../src/lib/auth-context';
import {
  LOGIN_MESSAGES,
  loginMobileForApi,
  validateLoginMobile,
  validateLoginPassword,
} from '../src/lib/login-messages';
import {
  loadRememberMePreferences,
  rememberMeAvailable,
  saveRememberMeFlag,
  saveRememberedMobile,
} from '../src/lib/remember-me';

function mapLoginApiError(err: unknown): string {
  if (err instanceof SessionExpiredError) {
    return LOGIN_MESSAGES.genericError;
  }
  if (!(err instanceof ApiRequestError)) {
    if (err instanceof Error && /Network request failed|Failed to fetch/.test(err.message)) {
      return 'Could not reach the server. Check your connection and try again.';
    }
    return LOGIN_MESSAGES.genericError;
  }
  if (err.status === 429 || err.error.code === AuthErrorCode.TooManyAttempts) {
    return LOGIN_MESSAGES.tooManyAttempts;
  }
  if (err.status === 401 && err.error.code === AuthErrorCode.InvalidCredentials) {
    return LOGIN_MESSAGES.invalidCredentials;
  }
  if (err.status === 401 && err.error.code === AuthErrorCode.TempPasswordExpired) {
    return LOGIN_MESSAGES.tempPasswordExpired;
  }
  return LOGIN_MESSAGES.genericError;
}

/** The root layout redirects once signed in (home, or the forced password change). */
export default function LoginScreen(): React.ReactElement {
  const { signIn } = useAuth();
  const showBrowserOptions = rememberMeAvailable();
  const [saved] = useState(loadRememberMePreferences);
  const [rememberMe, setRememberMe] = useState(saved.rememberMe);
  const [mobileNumber, setMobileNumber] = useState(saved.mobileNumber ?? '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mobileError, setMobileError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(): Promise<void> {
    const nextMobileError = validateLoginMobile(mobileNumber);
    const nextPasswordError = validateLoginPassword(password);
    setMobileError(nextMobileError);
    setPasswordError(nextPasswordError);
    setFormError(null);
    if (nextMobileError || nextPasswordError) return;

    setSubmitting(true);
    try {
      await signIn({
        mobileNumber: loginMobileForApi(mobileNumber),
        password: password.trim(),
        rememberMe,
      });
      if (rememberMe) saveRememberedMobile(mobileNumber);
      else saveRememberMeFlag(false);
    } catch (err) {
      setFormError(mapLoginApiError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCard>
      <View className="gap-2">
        <Text className="font-sans-medium text-sm uppercase tracking-widest text-primary">
          {APP_ORG_NAME}
        </Text>
        <Text className="font-sans-bold text-3xl text-on-surface">Welcome back</Text>
        <Text className="font-sans text-base text-on-surface-variant">
          Log in with your mobile number and password.
        </Text>
      </View>

      <View className="mt-10 gap-5">
        <TextInput
          label="Mobile number"
          value={mobileNumber}
          onChangeText={(text) => {
            setMobileNumber(text);
            if (mobileError !== undefined) setMobileError(validateLoginMobile(text));
          }}
          keyboardType="phone-pad"
          autoCapitalize="none"
          maxLength={10}
          placeholder="Enter Mobile Number"
          error={mobileError}
        />
        <TextInput
          label="Password"
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (passwordError !== undefined) setPasswordError(validateLoginPassword(text));
          }}
          secureTextEntry={!showPassword}
          placeholder="••••••••"
          error={passwordError}
          onSubmitEditing={() => void onSubmit()}
          rightAccessory={
            <PasswordToggle visible={showPassword} onToggle={() => setShowPassword((v) => !v)} />
          }
        />

        {showBrowserOptions ? (
          <View className="w-full flex-row items-center justify-between gap-3">
            <Checkbox
              className="min-w-0 flex-1"
              checked={rememberMe}
              onChange={(checked) => {
                setRememberMe(checked);
                saveRememberMeFlag(checked);
              }}
              accessibilityLabel="Remember me on this computer"
            >
              <Text className="font-sans text-base text-on-surface">
                Remember me on this computer
              </Text>
            </Checkbox>
            <Link
              href="/forgot-password"
              className="shrink-0 font-sans-semibold text-sm text-primary"
            >
              Forgot password?
            </Link>
          </View>
        ) : null}

        {formError ? (
          <View className="rounded-control bg-primary-50 px-4 py-3">
            <Text className="font-sans text-sm text-primary">{formError}</Text>
          </View>
        ) : null}

        <Button onPress={() => void onSubmit()} loading={submitting} label="Log in" className="mt-2" />
      </View>
    </AuthCard>
  );
}
