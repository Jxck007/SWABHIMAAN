import { ActionButton, type ActionButtonProps } from './ActionButton';

export function PrimaryButton(props: Omit<ActionButtonProps, 'variant'>) {
  return <ActionButton {...props} variant="primary" />;
}
