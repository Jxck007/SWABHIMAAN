import { useRouter } from 'expo-router';

export function useWelcomeBack() {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
}
