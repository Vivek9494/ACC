import { Ionicons } from '@expo/vector-icons';
import { BottomSheetTextInput } from '@gorhom/bottom-sheet';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ApiRequestError } from '@acc/api-client';
import { openAfterMenuClose } from '../../lib/open-after-menu-close';
import { colors } from '../../theme/colors';
import { radius } from '../../theme/radius';
import { TYPE } from '../../theme/typography';
import { AppBottomSheet, type AppBottomSheetHandle } from '../ui/AppBottomSheet';
import { Button } from '../ui/Button';
import {
  DEFAULT_PLACEHOLDER_COLOR,
  INPUT_SHADOW_STYLE,
  INPUT_TEXT_STYLE,
  labelClassName,
} from '../ui/fieldStyles';
import { Text } from '../ui/Text';

const NAME_MAX = 120;
const CLOSE_SIZE = 36;
const CLOSE_HIT_SLOP = Math.ceil((44 - CLOSE_SIZE) / 2);
const NAVY = '#01406D';
const CLOSE_FILL = '#E2EBF2';
const DIVIDER = '#DCEBEE';

export type NameFormMode = 'add' | 'edit';

export type NameFormTarget =
  | { mode: 'add' }
  | { mode: 'edit'; initialName: string };

export interface NameFormSheetProps {
  target: NameFormTarget | null;
  /** e.g. "Province" / "Center" — drives title, label, and default errors. */
  entityLabel: string;
  placeholder?: string;
  onDismiss: () => void;
  /** Receives trimmed name. Reject with Error / ApiRequestError to show under the field. */
  onSubmit: (name: string) => Promise<void>;
}

/** Shared Add / Edit name sheet for Geography entities (province, center). */
export function NameFormSheet({
  target,
  entityLabel,
  placeholder = 'e.g. Ontario',
  onDismiss,
  onSubmit,
}: NameFormSheetProps): ReactElement {
  const sheetRef = useRef<AppBottomSheetHandle>(null);
  const skipDismissCallbackRef = useRef(false);
  const [name, setName] = useState('');
  const [originalName, setOriginalName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selection, setSelection] = useState<{ start: number; end: number } | undefined>();

  const mode: NameFormMode | null = target?.mode ?? null;
  const fieldLabel = `${entityLabel} name`;

  const hydrate = useCallback((next: NameFormTarget) => {
    const initial = next.mode === 'edit' ? next.initialName : '';
    setName(initial);
    setOriginalName(initial);
    setError(null);
    setSaving(false);
    const end = initial.length;
    setSelection({ start: end, end });
  }, []);

  useEffect(() => {
    if (!target) {
      // Do NOT call dismiss() here. dismiss() on an never-presented
      // BottomSheetModal leaves status=DISMISSING and later present() no-ops
      // (gorhom handlePortalRender early-returns). Close via ✕ / Cancel / swipe.
      return;
    }
    skipDismissCallbackRef.current = false;
    hydrate(target);
    // Next frames: menu Portal (if any) has unmounted before present().
    const { cancel } = openAfterMenuClose(() => {
      sheetRef.current?.present();
    });
    return cancel;
  }, [hydrate, target]);

  const trimmed = name.trim();
  const unchanged = mode === 'edit' && trimmed === originalName.trim();
  const canSubmit = trimmed.length > 0 && !unchanged && !saving;

  const closeWithoutSaving = useCallback(() => {
    skipDismissCallbackRef.current = true;
    sheetRef.current?.dismiss();
    onDismiss();
  }, [onDismiss]);

  async function handleSubmit(): Promise<void> {
    if (!mode || !canSubmit) {
      return;
    }
    if (trimmed.length > NAME_MAX) {
      setError(`${entityLabel} name must be at most ${NAME_MAX} characters.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSubmit(trimmed);
      skipDismissCallbackRef.current = true;
      sheetRef.current?.dismiss();
      onDismiss();
    } catch (err) {
      setError(
        err instanceof ApiRequestError
          ? err.message
          : err instanceof Error
            ? err.message
            : `Could not ${mode === 'add' ? 'create' : 'update'} ${entityLabel.toLowerCase()}.`,
      );
    } finally {
      setSaving(false);
    }
  }

  const title = mode === 'add' ? `Add ${entityLabel}` : `Edit ${entityLabel}`;
  const primaryLabel = mode === 'add' ? 'Add' : 'Update';

  return (
    <AppBottomSheet
      ref={sheetRef}
      keyboardBehavior="interactive"
      keyboardBlurBehavior="restore"
      android_keyboardInputMode="adjustResize"
      onDismiss={() => {
        if (!skipDismissCallbackRef.current) {
          onDismiss();
        }
        skipDismissCallbackRef.current = false;
      }}
    >
      <View style={styles.header}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Pressable
          onPress={closeWithoutSaving}
          hitSlop={CLOSE_HIT_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Close"
          style={styles.closeButton}
        >
          <Ionicons name="close" size={18} color={NAVY} />
        </Pressable>
      </View>

      <View style={styles.body}>
        <Text className={labelClassName('brand')}>{fieldLabel}</Text>
        <BottomSheetTextInput
          value={name}
          onChangeText={(next) => {
            setName(next);
            setError(null);
            setSelection(undefined);
          }}
          selection={selection}
          onSelectionChange={(event) => {
            setSelection(event.nativeEvent.selection);
          }}
          placeholder={placeholder}
          placeholderTextColor={DEFAULT_PLACEHOLDER_COLOR}
          autoCapitalize="words"
          autoFocus
          maxLength={NAME_MAX}
          editable={!saving}
          style={[
            styles.input,
            INPUT_SHADOW_STYLE,
            INPUT_TEXT_STYLE,
            error ? styles.inputError : null,
          ]}
          accessibilityLabel={fieldLabel}
        />
        {error ? (
          <Text style={styles.errorText} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>

      <View style={styles.footer}>
        <Button
          variant="tertiary"
          label="Cancel"
          onPress={closeWithoutSaving}
          disabled={saving}
          className="flex-1"
        />
        <Button
          variant="primary"
          label={primaryLabel}
          loading={saving}
          disabled={!canSubmit}
          onPress={() => void handleSubmit()}
          className="flex-1"
        />
      </View>
    </AppBottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: DIVIDER,
  },
  title: {
    flex: 1,
    minWidth: 0,
    fontFamily: 'Montserrat_700Bold',
    fontSize: 18,
    lineHeight: 24,
    color: NAVY,
  },
  closeButton: {
    width: CLOSE_SIZE,
    height: CLOSE_SIZE,
    borderRadius: CLOSE_SIZE / 2,
    backgroundColor: CLOSE_FILL,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  input: {
    height: 52,
    borderWidth: 1,
    borderColor: '#DCEBEE',
    borderRadius: radius,
    paddingHorizontal: 20,
    paddingVertical: 0,
    color: colors.text,
    backgroundColor: '#FFFFFF',
    fontFamily: 'Montserrat_400Regular',
  },
  inputError: {
    borderColor: colors.error,
  },
  errorText: {
    marginTop: 8,
    marginLeft: 4,
    fontFamily: 'Montserrat_400Regular',
    fontSize: TYPE.body,
    lineHeight: 20,
    color: colors.error,
  },
  footer: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
});
