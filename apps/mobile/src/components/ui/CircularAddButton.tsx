import type { PressableProps } from 'react-native';

import {
  CircularHeaderIconButton,
  type CircularHeaderIconButtonShape,
} from './CircularHeaderIconButton';

export interface CircularAddButtonProps extends Omit<PressableProps, 'children'> {
  accessibilityLabel?: string;
  iconSize?: number;
  className?: string;
  /** `square` = 44×44 list/section headers; `pill` / `circle` elsewhere. */
  shape?: CircularHeaderIconButtonShape;
}

/** Primary orange "+" — dashboard section headers (Add tournament, etc.). */
export function CircularAddButton({
  accessibilityLabel = 'Add',
  iconSize = 22,
  className,
  shape = 'circle',
  ...props
}: CircularAddButtonProps): React.ReactElement {
  return (
    <CircularHeaderIconButton
      icon="add"
      accessibilityLabel={accessibilityLabel}
      iconSize={iconSize}
      className={className}
      shape={shape}
      {...props}
    />
  );
}
