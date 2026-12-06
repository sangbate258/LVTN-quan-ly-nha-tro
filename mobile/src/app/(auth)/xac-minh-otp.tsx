// SCR-05
import { Redirect, useFocusEffect, useNavigation, useRouter } from 'expo-router';
import { useCallback } from 'react';

import { Screen } from '@/components/auth-ui';
import { OtpForm } from '@/components/otp-form';
import { useAuth } from '@/lib/auth';

export default function OtpScreen() {
  const router = useRouter();
  const navigation = useNavigation();
  const { otp, setOtp, setResetToken, signIn } = useAuth();
  useFocusEffect(useCallback(() => () => setOtp(null), [setOtp]));

  if (!otp) return <Redirect href="/dang-nhap" />;
  return (
    <Screen title="Xác minh số điện thoại" hideTitle>
      <OtpForm
        challenge={otp}
        onChallengeChange={(next) => setOtp((current) => current === otp ? next : current)}
        submitTitle="Xác minh"
        onVerified={async (result) => {
          if (!navigation.isFocused()) return;
          if ('resetToken' in result) {
            setResetToken(result.resetToken);
            router.dismissTo('/quen-mat-khau');
          } else {
            await signIn(result);
          }
        }}
      />
    </Screen>
  );
}
