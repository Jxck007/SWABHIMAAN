import { StyleSheet } from 'react-native';
import { colors, radius, space, type } from '../ui/tokens';

export const manageSheet = StyleSheet.create({
  content:{gap:space.lg},
  panel:{padding:space.base,borderRadius:radius.panel,borderWidth:1,borderColor:colors.border,backgroundColor:colors.surface},
  header:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:space.sm},
  sectionTitle:{...type.button,color:colors.text,flexShrink:1},
  heading:{...type.headline,fontSize:21,lineHeight:29,color:colors.text},
  label:{...type.caption,fontSize:14,lineHeight:21,color:colors.secondary},
  value:{...type.body,color:colors.text},
  badge:{...type.caption,color:colors.secondary,backgroundColor:'#EFF1ED',borderRadius:radius.pill,paddingHorizontal:space.sm,paddingVertical:2,flexShrink:1,alignSelf:'flex-start'},
  positive:{color:colors.primary,backgroundColor:colors.primarySoft},
  pending:{color:'#684B0B',backgroundColor:'#F8EDD3'},
  failed:{color:colors.danger,backgroundColor:colors.dangerSoft},
  divider:{paddingTop:space.md,borderTopWidth:1,borderColor:colors.border},
});
