import { StyleSheet, View } from 'react-native';

export function SproutIcon({ color, size = 18 }: { color: string; size?: number }) {
  return (
    <View style={[styles.box, { width: size, height: size }]}>
      <View style={[styles.leafLeft, { backgroundColor: color }]} />
      <View style={[styles.leafRight, { backgroundColor: color }]} />
      <View style={[styles.stem, { backgroundColor: color }]} />
    </View>
  );
}

export function DashboardIcon({ color }: { color: string }) {
  return (
    <View style={styles.grid}>
      <View style={styles.gridRow}>
        <View style={[styles.tile, { borderColor: color }]} />
        <View style={[styles.tile, { borderColor: color }]} />
      </View>
      <View style={styles.gridRow}>
        <View style={[styles.tile, { borderColor: color }]} />
        <View style={[styles.tile, { borderColor: color }]} />
      </View>
    </View>
  );
}

export function MarketIcon({ color }: { color: string }) {
  return (
    <View style={styles.box}>
      <View style={[styles.awning, { borderColor: color }]} />
      <View style={[styles.storeBody, { borderColor: color }]} />
    </View>
  );
}

export function BidsIcon({ color }: { color: string }) {
  return (
    <View style={styles.box}>
      <View style={[styles.gavelHead, { backgroundColor: color }]} />
      <View style={[styles.gavelHandle, { backgroundColor: color }]} />
    </View>
  );
}

export function AccountIcon({ color }: { color: string }) {
  return (
    <View style={styles.box}>
      <View style={[styles.head, { borderColor: color }]} />
      <View style={[styles.shoulders, { borderColor: color }]} />
    </View>
  );
}

export function SearchIcon({ color }: { color: string }) {
  return (
    <View style={styles.box}>
      <View style={[styles.lens, { borderColor: color }]} />
      <View style={[styles.searchHandle, { backgroundColor: color }]} />
    </View>
  );
}

export function FilterIcon({ color }: { color: string }) {
  return (
    <View style={styles.filterWrap}>
      <View style={[styles.filterBar, { backgroundColor: color, width: 16 }]} />
      <View style={[styles.filterBar, { backgroundColor: color, width: 11 }]} />
      <View style={[styles.filterBar, { backgroundColor: color, width: 6 }]} />
    </View>
  );
}

export function BackArrowIcon({ color }: { color: string }) {
  return (
    <View style={styles.box}>
      <View style={[styles.backShaft, { backgroundColor: color }]} />
      <View style={[styles.backTop, { backgroundColor: color }]} />
      <View style={[styles.backBottom, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  leafLeft: { position: 'absolute', width: 8, height: 5, borderTopLeftRadius: 6, borderBottomRightRadius: 6, top: 4, left: 3, transform: [{ rotate: '-20deg' }] },
  leafRight: { position: 'absolute', width: 8, height: 5, borderTopRightRadius: 6, borderBottomLeftRadius: 6, top: 3, right: 3, transform: [{ rotate: '20deg' }] },
  stem: { position: 'absolute', width: 2, height: 9, bottom: 2, borderRadius: 1 },
  grid: { width: 18, height: 18, justifyContent: 'space-between' },
  gridRow: { flexDirection: 'row', justifyContent: 'space-between' },
  tile: { width: 7.5, height: 7.5, borderRadius: 2, borderWidth: 1.8 },
  awning: { width: 16, height: 5, borderWidth: 1.8, borderTopLeftRadius: 3, borderTopRightRadius: 3, marginBottom: 1 },
  storeBody: { width: 14, height: 9, borderWidth: 1.8, borderTopWidth: 0, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  gavelHead: { position: 'absolute', width: 11, height: 5, borderRadius: 1.5, top: 4, left: 3, transform: [{ rotate: '-35deg' }] },
  gavelHandle: { position: 'absolute', width: 11, height: 2.2, borderRadius: 1, bottom: 5, right: 2, transform: [{ rotate: '45deg' }] },
  head: { width: 7, height: 7, borderRadius: 3.5, borderWidth: 1.8, marginBottom: 2 },
  shoulders: { width: 13, height: 6, borderTopLeftRadius: 6, borderTopRightRadius: 6, borderWidth: 1.8, borderBottomWidth: 0 },
  lens: { width: 11, height: 11, borderRadius: 5.5, borderWidth: 1.8, position: 'absolute', top: 3, left: 3 },
  searchHandle: { width: 6, height: 2, borderRadius: 1, position: 'absolute', bottom: 4, right: 3, transform: [{ rotate: '45deg' }] },
  filterWrap: { width: 18, height: 16, alignItems: 'center', justifyContent: 'center', gap: 3 },
  filterBar: { height: 2, borderRadius: 1 },
  backShaft: { position: 'absolute', width: 14, height: 2, borderRadius: 1 },
  backTop: { position: 'absolute', width: 7, height: 2, borderRadius: 1, left: 2, top: 6.5, transform: [{ rotate: '-45deg' }] },
  backBottom: { position: 'absolute', width: 7, height: 2, borderRadius: 1, left: 2, bottom: 6.5, transform: [{ rotate: '45deg' }] },
});
