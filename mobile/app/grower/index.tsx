import { Redirect } from 'expo-router';

/** Both workspaces live in one shell. Kept so an older link still opens the app. */
export default function GrowerRoute() { return <Redirect href="/market" />; }
