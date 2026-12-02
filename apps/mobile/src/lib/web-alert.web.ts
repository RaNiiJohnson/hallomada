import { Alert, type AlertButton } from 'react-native';

/**
 * react-native-web ships Alert.alert as a no-op, so every confirmation in the
 * app (sign out, delete, leave a community…) silently did nothing on the web.
 * This maps it to the browser dialogs: a plain message uses window.alert, and
 * each action is offered through window.confirm until one is accepted.
 */
Alert.alert = (title: string, message?: string, buttons?: AlertButton[]) => {
  if (typeof window === 'undefined') return;
  const text = [title, message].filter(Boolean).join('\n\n');
  const cancel = buttons?.find((button) => button.style === 'cancel');
  const actions = buttons?.filter((button) => button.style !== 'cancel') ?? [];

  if (actions.length === 0) {
    window.alert(text);
    cancel?.onPress?.();
    return;
  }
  for (const action of actions) {
    const question = actions.length === 1 ? text : `${text}\n\n${action.text ?? 'OK'} ?`;
    if (window.confirm(question)) {
      action.onPress?.();
      return;
    }
  }
  cancel?.onPress?.();
};
