import { useEffect, type ReactElement } from 'react';

import { useGuestProvince } from '../../lib/guest-province-context';
import { GuestProvinceExplainerSheet } from './GuestProvinceExplainerSheet';
import { GuestProvincePickerSheet } from './GuestProvincePickerSheet';

/**
 * Mount once under guest tabs — runs first-visit detection and hosts sheets.
 */
export function GuestProvinceHost(): ReactElement {
  const {
    preference,
    provinces,
    pickerMessage,
    ensureGuestProvince,
    showExplainer,
    showPicker,
    acceptExplainerUseLocation,
    acceptExplainerChooseProvince,
    closeExplainer,
    closePicker,
    selectProvince,
    useCurrentLocation,
  } = useGuestProvince();

  useEffect(() => {
    ensureGuestProvince();
  }, [ensureGuestProvince]);

  return (
    <>
      <GuestProvinceExplainerSheet
        visible={showExplainer}
        onUseLocation={() => {
          void acceptExplainerUseLocation();
        }}
        onChooseProvince={acceptExplainerChooseProvince}
        onDismiss={closeExplainer}
      />
      <GuestProvincePickerSheet
        visible={showPicker}
        provinces={provinces}
        selectedProvinceId={preference?.provinceId}
        message={pickerMessage}
        onSelect={(province) => {
          void selectProvince(province);
        }}
        onUseCurrentLocation={() => {
          void useCurrentLocation();
        }}
        onDismiss={closePicker}
      />
    </>
  );
}
