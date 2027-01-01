import { type ThemeColors, radius, space } from '../ui/tokens';
import { ThemedText as Text, useThemedStyles } from '../ui/theme';
import { Image, Platform, Pressable, StyleSheet, View } from 'react-native';
import { maskPhone } from '../auth/format';
import { previewAuth } from '../auth/service';
import { type SavedBusiness } from '../market/journey';
import { languageFonts, type Locale } from '../onboarding/copy';
import { addressSummary } from '../setup/address';
import { businessReviewEnabled } from '../setup/business-verification';
import { identityReviewCopy } from '../setup/identity-review-copy';
import { AppBottomSheet } from '../ui/AppBottomSheet';
import { profileCopy } from './copy';
import { helpCopy } from './help-copy';
import { settingsCopy } from './settings-copy';
import { createManageSheet } from './manage-sheet-styles';

/** 'details' is the Business & Aadhaar drawer: business details, Aadhaar and the number.
 * 'all' is the number and Aadhaar status; 'business' is the business details alone.
 * None starts a check: Verify lives in one place, on the Profile card. */
export type AccountSection='all'|'business'|'details';

export function AccountSecuritySheet({locale,phoneHint,phoneVerified,business,businessVerified,onClose,onEditBusiness,identityConfirmed,restoreFocus,section='all'}:{
  locale:Locale;
  phoneHint:string;
  phoneVerified:boolean;
  business?:SavedBusiness;
  businessVerified:boolean;
  onClose:()=>void;
  onEditBusiness:()=>void;
  identityConfirmed:boolean;
  restoreFocus?:'profile-business-action';
  section?:AccountSection;
}) {
  const ui = useThemedStyles(createManageSheet, locale);
  const styles = useThemedStyles(createStyles, locale);
  const c=profileCopy[locale], fonts=languageFonts(locale,Platform.OS==='web');
  const title=section==='business'?c.business:section==='details'?helpCopy[locale].detailsTitle:c.account;
  const identity=section==='all'||section==='details', showBusiness=section==='business'||section==='details';
  const regular={fontFamily:fonts.regular}, strong={fontFamily:fonts.strong};
  const maskedNumber=/^[0-9]{4}$/.test(phoneHint)?maskPhone(phoneHint):null;
  const status=(text:string,verified:boolean)=> <Text style={[ui.badge,strong,verified&&ui.positive]}>{text}</Text>;
  return <AppBottomSheet locale={locale} title={title} closeLabel={c.closeSheet} onClose={onClose} slide onShow={()=>{
    if(Platform.OS==='web'&&restoreFocus) requestAnimationFrame(()=>{
      document.querySelector<HTMLElement>('[data-testid="'+restoreFocus+'"]')?.focus({preventScroll:true});
    });
  }}>
    <View testID="account-security-sheet" accessibilityLanguage={locale} style={ui.content}>
      {showBusiness&&<View style={[ui.panel,styles.group]} testID="profile-business">
        <View style={[ui.header,styles.nowrap]}>
          <Text accessibilityRole="header" style={[ui.sectionTitle,strong]}>{business?c.businessShort:c.noBusiness}</Text>
          <View style={styles.actions}>
            <Pressable testID="profile-business-action" accessibilityRole="button" accessibilityLanguage={locale}
              accessibilityLabel={business?c.editBusiness:c.addBusiness}
              onPress={onEditBusiness} style={({pressed})=>[styles.editIconButton,pressed&&styles.editPressed]}>
              <Image source={require('../../assets/profile/edit-pencil.png')} accessible={false} aria-hidden style={styles.editIcon}/>
            </Pressable>
          </View>
        </View>
        {business ? <View style={styles.businessFields}>
          <View style={styles.businessIdentity}>
            <Text testID="account-business-name" style={[ui.heading,strong]}>{business.market}</Text>
            {businessVerified?<View testID="profile-business-verified">{status(businessReviewEnabled?identityReviewCopy[locale].businessSample:c.businessVerified,!businessReviewEnabled)}</View>
              :section==='details'&&<View testID="profile-business-unverified">{status(c.notVerified,false)}</View>}
          </View>
          <View style={styles.fields}>
            <View style={[ui.divider,styles.field]}>
              <Text style={[ui.label,regular]}>{settingsCopy[locale].businessOwner}</Text>
              <Text testID="account-business-full-name" style={[ui.value,regular]}>{business.name}</Text>
            </View>
            {!!business.gst&&<View style={[ui.divider,styles.field]}>
              <Text style={[ui.label,regular]}>GST</Text>
              <Text testID="account-business-gst" style={[ui.value,regular]}>{business.gst}</Text>
            </View>}
            <View style={[ui.divider,styles.field]}>
              <Text style={[ui.label,regular]}>{c.address}</Text>
              <Text testID="account-business-address" style={[ui.value,regular]}>{addressSummary(business.location.address)}</Text>
            </View>
          </View>
        </View> : null}
      </View>}
      {identity&&<View style={[ui.panel,styles.group]} testID="security-aadhaar">
        <View style={ui.header}><Text accessibilityRole="header" style={[ui.sectionTitle,strong]}>{identityReviewCopy[locale].title}</Text>
          {status(identityConfirmed?identityReviewCopy[locale].completed:identityReviewCopy[locale].pending,identityConfirmed)}</View>
      </View>}
      {identity&&<View style={[ui.panel,styles.group]} testID="security-mobile">
        <View style={ui.header}>
          <Text accessibilityRole="header" style={[ui.sectionTitle,strong]}>{c.mobileNumber}</Text>
          {status(phoneVerified&&!!maskedNumber?(previewAuth?c.phonePreviewConfirmed:c.phoneVerified):c.phoneNotVerified,phoneVerified&&!!maskedNumber&&!previewAuth)}
        </View>
        <Text testID="security-masked-phone" style={[ui.heading,strong]}>{maskedNumber??c.unverifiedPhone}</Text>
        <Text style={[ui.divider,ui.label,regular]} testID="security-phone-readonly">{c.phoneReadOnly}</Text>
      </View>}
    </View>
  </AppBottomSheet>;
}

const createStyles=(colors: ThemeColors) => StyleSheet.create({
  group:{gap:space.sm},nowrap:{flexWrap:'nowrap'},
  businessFields:{gap:space.sm},
  businessIdentity:{gap:space.xs},
  fields:{gap:space.sm},
  field:{gap:space.xs},
  actions:{marginVertical:-space.sm},
  editIconButton:{width:48,height:48,alignItems:'center',justifyContent:'center',borderRadius:radius.control},
  editIcon:{width:19,height:19,tintColor:colors.primary},
  editPressed:{backgroundColor:colors.primarySoft},
});
