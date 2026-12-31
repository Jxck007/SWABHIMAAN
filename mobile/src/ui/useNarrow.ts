import { useWindowDimensions } from 'react-native';

/** The smallest phones (320 dp). Text keeps its size and controls stay 48 dp: side space, pictures and columns give way first. */
export const narrowWidth = 350;
export function useNarrow() { return useWindowDimensions().width < narrowWidth; }
