import { ActionButton, type ActionButtonProps } from './ActionButton';

export function SecondaryButton(props: Omit<ActionButtonProps, 'variant'>) {
  return <ActionButton {...props} variant="secondary" />;
}
