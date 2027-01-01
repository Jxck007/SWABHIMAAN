import { type ThemeColors, radius, size, space, type } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { languageFonts, onboardingCopy, type Locale } from './copy';
import type { TradingMode } from './trading-mode';
import { RoleBadge } from '../ui/RoleBadge';
import { useEffect, useRef, useState } from 'react';

const labels: Record<Locale,string> = {
  en: 'Trading workspace', ta: 'வர்த்தகப் பகுதி', hi: 'व्यापार का क्षेत्र',
};

let pendingKeyboardFocus: TradingMode|null=null;

/** Available only when a single account has both trading preferences. */
export function TradingModeSwitch({locale,mode,onChange,compact=false}:{locale:Locale;mode:TradingMode;onChange:(mode:TradingMode)=>void;compact?:boolean}) {
  const styles = useThemedStyles(createStyles);
  const fonts=languageFonts(locale), c=onboardingCopy[locale].roleLabels;
  const [focused, setFocused] = useState<TradingMode|null>(null);
  const group=useRef<View>(null);
  useEffect(()=>{
    if(Platform.OS!=='web')return;
    const element=group.current as unknown as HTMLElement|null;
    if(!element)return;
    if(pendingKeyboardFocus===mode){
      pendingKeyboardFocus=null;
      element.querySelector<HTMLElement>('[aria-checked="true"]')?.focus({preventScroll:true});
    }
    const handle=(event:KeyboardEvent)=>{
      const radios=Array.from(element.querySelectorAll<HTMLElement>('[role="radio"]'));
      const active=radios.indexOf(event.target as HTMLElement);
      if(active<0)return;
      const next=event.key==='Home'?0:event.key==='End'?1:['ArrowLeft','ArrowUp','ArrowRight','ArrowDown'].includes(event.key)?1-active:-1;
      if(next<0)return;
      event.preventDefault();
      const target=(['buyer','grower'] as const)[next];
      if(target===mode){radios[next]?.focus();return;}
      pendingKeyboardFocus=target;
      onChange(target);
    };
    element.addEventListener('keydown',handle);
    return ()=>element.removeEventListener('keydown',handle);
  },[mode,onChange]);
  return <View style={[styles.outer,compact&&styles.outerCompact]}>
    <View ref={group} accessibilityRole="radiogroup" accessibilityLabel={labels[locale]} testID="trading-mode-switch" style={styles.group}>
      {(['buyer','grower'] as const).map((item)=><Pressable
        key={item} testID={`trading-mode-${item}`} accessibilityRole="radio" accessibilityLanguage={locale}
        accessibilityState={{checked:item===mode}} aria-checked={item===mode} accessibilityLabel={c[item]} {...(Platform.OS==='web'?{lang:locale}:{})}
        tabIndex={item===mode?0:-1} onPress={()=>{if(item!==mode)onChange(item);}}
        onFocus={event=>setFocused(Platform.OS!=='web'||(event.target as unknown as HTMLElement)?.matches?.(':focus-visible')?item:null)}
        onBlur={()=>setFocused(null)}
        style={({pressed})=>[styles.segment,item===mode&&(compact?styles.compactSelected:styles.selected),focused===item&&styles.focused,pressed&&styles.pressed]}>
        <RoleBadge role={item} size={24} active={item === mode} />
        <Text style={[styles.label,{fontFamily:fonts.strong},item===mode&&(compact?styles.compactSelectedLabel:styles.selectedLabel)]}>{c[item]}</Text>
      </Pressable>)}
    </View>
  </View>;
}
const createStyles=(colors: ThemeColors) => StyleSheet.create({
  outer:{backgroundColor:colors.canvas,paddingHorizontal:space.base,paddingVertical:space.xs},
  group:{flexDirection:'row',alignSelf:'center',width:'100%',maxWidth:size.contentMax,borderWidth:1,borderColor:colors.border,borderRadius:radius.panel,padding:space.xs/2,backgroundColor:colors.surface,gap:space.xs},
  segment:{flex:1,minHeight:size.touch,margin:1,borderRadius:radius.control,flexDirection:'row',gap:space.xs+2,justifyContent:'center',alignItems:'center',paddingVertical:space.sm,paddingHorizontal:space.sm},
  outerCompact:{backgroundColor:'transparent',paddingHorizontal:0,paddingVertical:0},
  compactSelected:{backgroundColor:colors.primarySoft},
  compactSelectedLabel:{color:colors.primary},
  selected:{backgroundColor:colors.primary},
  label:{...type.button,color:colors.primary,textAlign:'center',flexShrink:1},
  selectedLabel:{color:colors.onPrimary},
  focused:{outlineColor:colors.focus,outlineWidth:2,outlineOffset:1,outlineStyle:'solid'},
  pressed:{opacity:.82},
});
